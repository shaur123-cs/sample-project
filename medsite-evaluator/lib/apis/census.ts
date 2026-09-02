// U.S. Census Bureau ACS 5-Year Estimates — no API key required (key raises rate limits)
// Docs: https://www.census.gov/data/developers/data-sets/acs-5year.html
//
// FIPS resolution strategy (most → least reliable):
//   1. Census coordinates geocoder (lat/lng → county FIPS) — uses site lat/lng from Nominatim
//   2. Census address geocoder  (street + city + state → county FIPS)
//   3. Census address geocoder  (city + state only, no street — some addresses not in Census DB)

export interface CensusDemographics {
  totalPopulation:       number
  adultPopulation:       number  // 18+ residents — correct denominator for CDC PLACES rates
  targetPopulation:      number  // ages 45–74 (legacy; scorer recomputes from ageDistribution per profile)
  medianAge:             number
  medianHouseholdIncome: number  // 0 when Census returns sentinel (−666666666) or suppressed
  ageDistribution:       { group: string; count: number }[]
}

interface CensusRow { [key: string]: string }

const sum = (row: CensusRow, keys: string[]): number =>
  keys.reduce((s, k) => s + (parseInt(row[k]) || 0), 0)

// Census uses −666666666 as a "not applicable / data suppressed" sentinel.
// Must be detected BEFORE any arithmetic — parseInt returns a truthy negative number.
const CENSUS_SUPPRESSED = -666666666

function parseCensusInt(val: string | undefined): number {
  const n = parseInt(val ?? '')
  if (isNaN(n) || n === CENSUS_SUPPRESSED || n < 0) return 0
  return n
}

function round1(v: number): number {
  return Math.round(v * 10) / 10
}

async function fetchACS(vars: string[], state: string, county: string): Promise<CensusRow | null> {
  const apiKey = process.env.CENSUS_API_KEY ? `&key=${process.env.CENSUS_API_KEY}` : ''
  const url = `https://api.census.gov/data/2022/acs/acs5?get=${vars.join(',')}&for=county:${county}&in=state:${state}${apiKey}`
  try {
    const res = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(12000) })
    const text = await res.text()
    if (!res.ok) {
      console.log('[Census] ACS 2022 HTTP', res.status, 'for state', state, 'county', county)
      console.log('[Census] ACS error body:', text.slice(0, 300))
      return null
    }
    const rows: string[][] = JSON.parse(text)
    if (rows.length < 2) { console.log('[Census] ACS 2022: empty response'); return null }
    const headers = rows[0]
    const dataRow  = rows[1]
    const result   = Object.fromEntries(headers.map((h, i) => [h, dataRow[i]]))

    // ── Audit log: raw values for traceability ──
    const rawIncome = result['B19013_001E']
    const rawPop    = result['B01003_001E']
    const rawAge    = result['B01002_001E']
    console.log('[Census] ── ACS Raw Values ──────────────────────────────────')
    console.log(`[Census]  Geography : state=${state} county=${county} (FIPS ${state.padStart(2,'0')}${county.padStart(3,'0')})`)
    console.log(`[Census]  Total pop  B01003_001E = ${rawPop}`)
    console.log(`[Census]  Median age B01002_001E = ${rawAge}`)
    console.log(`[Census]  Med income B19013_001E = ${rawIncome}  [sentinel=${CENSUS_SUPPRESSED}]`)
    console.log(`[Census]  Income suppressed? ${parseInt(rawIncome) === CENSUS_SUPPRESSED}`)
    console.log('[Census] ───────────────────────────────────────────────────')

    return result
  } catch (e) { console.log('[Census] ACS fetch error:', e); return null }
}

async function fetchPriorPop(stateFips: string, countyFips: string): Promise<{ pop: number; year: number } | null> {
  try {
    const apiKey = process.env.CENSUS_API_KEY ? `&key=${process.env.CENSUS_API_KEY}` : ''
    const url = `https://api.census.gov/data/2019/acs/acs5?get=B01003_001E&for=county:${countyFips}&in=state:${stateFips}${apiKey}`
    const res = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(10000) })
    if (!res.ok) return null
    const rows: string[][] = await res.json()
    if (rows.length < 2) return null
    const n = parseInt(rows[1][0])
    if (isNaN(n) || n === CENSUS_SUPPRESSED || n <= 0) return null
    return { pop: n, year: 2019 }
  } catch { return null }
}

// ──────────────────────────────────────────────────────────────────────────────
// FIPS Resolution — coordinates (primary, most reliable)
// Uses Census geocoder coordinates endpoint with lat/lng from Nominatim.
// Much more reliable than address geocoder for non-standard addresses.
// ──────────────────────────────────────────────────────────────────────────────
export async function getCountyFIPSByCoords(lat: number, lng: number): Promise<{ stateFips: string; countyFips: string; countyName: string } | null> {
  try {
    // Census coordinates endpoint: x = longitude, y = latitude
    const url = `https://geocoding.geo.census.gov/geocoder/geographies/coordinates?x=${lng}&y=${lat}&benchmark=Public_AR_Current&vintage=Current_Current&format=json`
    console.log('[Census] FIPS from coordinates:', url)
    const res = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(12000) })
    if (!res.ok) { console.log('[Census] Coords FIPS HTTP', res.status); return null }
    const geo = await res.json()
    const county = geo?.result?.geographies?.Counties?.[0]
    if (!county) { console.log('[Census] Coords FIPS: no county for', lat, lng); return null }
    // Prefer NAME ("Forsyth County") over BASENAME ("Forsyth") for full display label
    const result = {
      stateFips:  county.STATE   as string,
      countyFips: county.COUNTY  as string,
      countyName: (county.NAME ?? county.BASENAME) as string,
    }
    console.log(`[Census] Coords FIPS → ${result.countyName} (${result.stateFips}/${result.countyFips})`)
    return result
  } catch (e) { console.log('[Census] Coords FIPS error:', e); return null }
}

// ──────────────────────────────────────────────────────────────────────────────
// FIPS Resolution — address geocoder (fallback)
// ──────────────────────────────────────────────────────────────────────────────
async function getCountyFIPSByAddress(street: string, city: string, state: string): Promise<{ stateFips: string; countyFips: string; countyName: string } | null> {
  const tryGeocode = async (url: string): Promise<{ stateFips: string; countyFips: string; countyName: string } | null> => {
    try {
      console.log('[Census] Address FIPS:', url)
      const res = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(12000) })
      if (!res.ok) { console.log('[Census] Address FIPS HTTP', res.status); return null }
      const geo = await res.json()
      const county = geo?.result?.addressMatches?.[0]?.geographies?.Counties?.[0]
      if (!county) return null
      return {
        stateFips:  county.STATE   as string,
        countyFips: county.COUNTY  as string,
        countyName: (county.NAME ?? county.BASENAME) as string,   // "Forsyth County" not "Forsyth"
      }
    } catch (e) { console.log('[Census] Address FIPS error:', e); return null }
  }

  const base = 'https://geocoding.geo.census.gov/geocoder/geographies/address'
  const benchmark = 'benchmark=Public_AR_Current&vintage=Current_Current&format=json'

  // Attempt 1: full street + city + state
  if (street.trim()) {
    const r = await tryGeocode(`${base}?street=${encodeURIComponent(street)}&city=${encodeURIComponent(city)}&state=${encodeURIComponent(state)}&${benchmark}`)
    if (r) { console.log(`[Census] Address FIPS (full) → ${r.countyName}`); return r }
  }

  // Attempt 2: city + state only
  const r2 = await tryGeocode(`${base}?city=${encodeURIComponent(city)}&state=${encodeURIComponent(state)}&${benchmark}`)
  if (r2) { console.log(`[Census] Address FIPS (city-only) → ${r2.countyName}`); return r2 }

  console.log('[Census] Address FIPS: all attempts failed for', city, state)
  return null
}

// ──────────────────────────────────────────────────────────────────────────────
// Result types
// ──────────────────────────────────────────────────────────────────────────────
export interface CensusDemographicsResult {
  demographics:        CensusDemographics
  stateFips:           string
  countyFips:          string
  countyName:          string
  fips5:               string   // 5-digit: stateFips + countyFips
  annualizedGrowthPct: number | null
  censusAvailable:     boolean  // true when ACS returned real data; false when only FIPS was resolved
  growthTrace: {         // for audit display
    pop2019:      number | null
    pop2022:      number
    yearsElapsed: number
    formula:      string
  }
}

// ──────────────────────────────────────────────────────────────────────────────
// Main export
// coords: lat/lng from Nominatim geocoder — enables reliable FIPS lookup
// ──────────────────────────────────────────────────────────────────────────────
export async function fetchDemographics(
  street: string,
  city:   string,
  state:  string,
  coords?: { lat: number; lng: number }
): Promise<CensusDemographicsResult | null> {

  // Step 1: Get county FIPS — coordinates first (most reliable), address fallback
  let fips: { stateFips: string; countyFips: string; countyName: string } | null = null
  if (coords) {
    fips = await getCountyFIPSByCoords(coords.lat, coords.lng)
  }
  if (!fips) {
    fips = await getCountyFIPSByAddress(street, city, state)
  }
  if (!fips) {
    console.log('[Census] FIPS resolution failed — cannot fetch ACS data')
    return null
  }

  const { stateFips, countyFips, countyName } = fips
  const fips5 = stateFips.padStart(2, '0') + countyFips.padStart(3, '0')
  console.log(`[Census] Using FIPS ${fips5} (${countyName}) for ACS query`)

  // ACS B01001 variable mapping (2022 ACS 5-Year)
  // Verified against Census metadata: https://api.census.gov/data/2022/acs/acs5/variables.json
  // B01001 Female sub-table runs 026E–049E only (026E=Female total, 049E=Female 85+).
  // Variables 050E+ DO NOT EXIST and cause HTTP 400 "unknown variable" errors.
  //
  // Male:   003–006=<18, 007–012=18–34, 013–014=35–44,
  //         015–016=45–54, 017–019=55–64, 020–022=65–74, 023–025=75+
  // Female: 027–030=<18, 031–036=18–34, 037–038=35–44,
  //         039–040=45–54, 041–043=55–64, 044–046=65–74, 047–049=75+
  const vars = [
    'B01003_001E', // total population
    'B01002_001E', // median age
    'B19013_001E', // median household income (−666666666 = suppressed)
    // Male age groups
    'B01001_003E','B01001_004E','B01001_005E','B01001_006E',
    'B01001_007E','B01001_008E','B01001_009E','B01001_010E','B01001_011E','B01001_012E',
    'B01001_013E','B01001_014E',
    'B01001_015E','B01001_016E',
    'B01001_017E','B01001_018E','B01001_019E',
    'B01001_020E','B01001_021E','B01001_022E',
    'B01001_023E','B01001_024E','B01001_025E',
    // Female age groups (verified — table ends at 049E)
    'B01001_027E','B01001_028E','B01001_029E','B01001_030E',
    'B01001_031E','B01001_032E','B01001_033E','B01001_034E','B01001_035E','B01001_036E',
    'B01001_037E','B01001_038E',
    'B01001_039E','B01001_040E',           // Female 45–54  (45–49, 50–54)
    'B01001_041E','B01001_042E','B01001_043E', // Female 55–64  (55–59, 60–61, 62–64)
    'B01001_044E','B01001_045E','B01001_046E', // Female 65–74  (65–66, 67–69, 70–74)
    'B01001_047E','B01001_048E','B01001_049E', // Female 75+    (75–79, 80–84, 85+)
  ]

  const [row, priorResult] = await Promise.all([
    fetchACS(vars, stateFips, countyFips),
    fetchPriorPop(stateFips, countyFips),
  ])
  if (!row) {
    // ACS request failed (bad variables, network, or key issue) but FIPS is known.
    // Return partial result so callers can still:
    //   • pass FIPS to CDC PLACES for disease-prevalence data
    //   • show county-level geography labels in the UI
    // Population/income fields are 0 — callers must check censusAvailable before displaying them.
    console.log(`[Census] ACS failed — preserving geography ${countyName} (${fips5}), censusAvailable=false`)
    return {
      demographics: {
        totalPopulation:       0,
        adultPopulation:       0,
        targetPopulation:      0,
        medianAge:             0,
        medianHouseholdIncome: 0,
        ageDistribution:       [],
      },
      stateFips,
      countyFips,
      countyName,
      fips5,
      annualizedGrowthPct: null,
      censusAvailable: false,
      growthTrace: { pop2019: null, pop2022: 0, yearsElapsed: 3, formula: 'N/A (ACS request failed)' },
    }
  }

  const totalPop   = parseCensusInt(row['B01003_001E'])
  const medianAge  = parseFloat(row['B01002_001E'] ?? '0') || 0

  // Income: must handle Census suppression sentinel explicitly
  const rawIncomeStr = row['B19013_001E'] ?? ''
  const rawIncomeInt = parseInt(rawIncomeStr)
  const medianIncome = (!isNaN(rawIncomeInt) && rawIncomeInt > 0 && rawIncomeInt !== CENSUS_SUPPRESSED)
    ? rawIncomeInt
    : 0
  console.log(`[Census] Income audit: raw="${rawIncomeStr}" parsed=${rawIncomeInt} used=${medianIncome}`)

  // Age groups
  const mUnder18 = sum(row, ['B01001_003E','B01001_004E','B01001_005E','B01001_006E'])
  const fUnder18 = sum(row, ['B01001_027E','B01001_028E','B01001_029E','B01001_030E'])
  const m1834    = sum(row, ['B01001_007E','B01001_008E','B01001_009E','B01001_010E','B01001_011E','B01001_012E'])
  const f1834    = sum(row, ['B01001_031E','B01001_032E','B01001_033E','B01001_034E','B01001_035E','B01001_036E'])
  const m3544    = sum(row, ['B01001_013E','B01001_014E'])
  const f3544    = sum(row, ['B01001_037E','B01001_038E'])
  const m4554    = sum(row, ['B01001_015E','B01001_016E'])
  const f4554    = sum(row, ['B01001_039E','B01001_040E'])           // Female 45–54 (45–49, 50–54)
  const m5564    = sum(row, ['B01001_017E','B01001_018E','B01001_019E'])
  const f5564    = sum(row, ['B01001_041E','B01001_042E','B01001_043E']) // Female 55–64 (55–59, 60–61, 62–64)
  const m6574    = sum(row, ['B01001_020E','B01001_021E','B01001_022E'])
  const f6574    = sum(row, ['B01001_044E','B01001_045E','B01001_046E']) // Female 65–74 (65–66, 67–69, 70–74)
  const m75p     = sum(row, ['B01001_023E','B01001_024E','B01001_025E'])
  const f75p     = sum(row, ['B01001_047E','B01001_048E','B01001_049E']) // Female 75+  (75–79, 80–84, 85+)

  const under18Total  = mUnder18 + fUnder18
  const adultPopulation = Math.max(0, totalPop - under18Total)

  // Legacy targetPopulation (45–74 only) — scorer recalculates per profile
  const targetPop = (m4554 + m5564 + m6574) + (f4554 + f5564 + f6574)

  // Population growth
  const pop2022    = totalPop
  const pop2019    = priorResult?.pop ?? null
  const yearsElapsed = 3 // 2022 − 2019
  const annualizedGrowthPct = (pop2019 && pop2019 > 0 && pop2022 > 0)
    ? round1(((pop2022 / pop2019) ** (1 / yearsElapsed) - 1) * 100)
    : null
  const growthFormula = pop2019
    ? `((${pop2022.toLocaleString()} / ${pop2019.toLocaleString()})^(1/${yearsElapsed}) − 1) × 100 = ${annualizedGrowthPct}%`
    : 'N/A (2019 ACS not available)'

  console.log(`[Census] Growth audit: pop2019=${pop2019} pop2022=${pop2022} CAGR=${annualizedGrowthPct}%/yr`)
  console.log(`[Census] Growth formula: ${growthFormula}`)
  console.log(`[Census] adultPop=${adultPopulation} (totalPop=${totalPop} − under18=${under18Total})`)

  const demographics: CensusDemographics = {
    totalPopulation:       totalPop,
    adultPopulation,
    targetPopulation:      targetPop,
    medianAge,
    medianHouseholdIncome: medianIncome,
    ageDistribution: [
      { group: '0–17',  count: mUnder18 + fUnder18 },
      { group: '18–34', count: m1834 + f1834 },
      { group: '35–44', count: m3544 + f3544 },
      { group: '45–54', count: m4554 + f4554 },
      { group: '55–64', count: m5564 + f5564 },
      { group: '65–74', count: m6574 + f6574 },
      { group: '75+',   count: m75p  + f75p  },
    ],
  }

  return {
    demographics,
    stateFips,
    countyFips,
    countyName,
    fips5,
    annualizedGrowthPct,
    censusAvailable: true,
    growthTrace: { pop2019, pop2022, yearsElapsed, formula: growthFormula },
  }
}
