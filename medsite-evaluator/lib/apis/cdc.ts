// CDC PLACES API — free, no key required
// Datasets verified against data.cdc.gov Socrata schema (2025-08):
//   County: i46a-9kgh  GIS-friendly, one wide row per county, field=countyfips (text)
//   City:   swc5-untb  Long format, one row per measure/city,  field=locationname (text)
//
// Key schema facts (from GET /api/views/{id}.json):
//   County row fields: countyfips, stateabbr, countyname, totalpopulation, totalpop18plus,
//                      {measureid_lower}_crudeprev, {measureid_lower}_adjprev,
//                      {measureid_lower}_crude95ci, {measureid_lower}_adj95ci
//   City row fields:   locationname, stateabbr, measureid, datavaluetypeid,
//                      data_value, totalpopulation, totalpop18plus, locationid
//     datavaluetypeid: "CrdPrv" = crude | "AgeAdj" = age-adjusted
//
// IMPORTANT — denominators:
//   All CDC PLACES crude-prevalence measures use adults 18+ as the denominator.
//   Exception: BPMED (taking BP medication) denominator is adults WITH diagnosed hypertension.
//   BPMED is excluded from count estimates for this reason.
//   Patient count formula: crudePrevalence/100 × totalpop18plus

export interface DiseasePrevalence {
  condition:              string
  measureId:              string
  crudePrevalence:        number          // CDC PLACES crude prevalence % (adults 18+)
  ageAdjustedPrevalence?: number          // CDC PLACES age-adjusted prevalence %
  populationDenominator:  'adults18plus' | 'conditional'  // 'conditional' = not all adults
  estimatedAffectedAdults: number         // crudePrevalence/100 × adultPop18plus
  denominatorPopulation:  number          // actual adults 18+ count used for estimation (CDC's own totalpop18plus)
  // Backward-compat aliases (used by scorer and existing UI)
  rate:  number   // = crudePrevalence
  count: number   // = estimatedAffectedAdults
}

export interface DiseasePrevalenceResult {
  conditions:            DiseasePrevalence[]
  cdcSource:             'city' | 'county' | 'none'
  geographicLevel:       string
  datasetUsed:           string
  measuresMatched:       number
  // Differentiates a real "no data" from a query/API failure.
  // Only NO_RECORDS after a valid query should display as "local data unavailable".
  queryStatus:           'SUCCESS' | 'API_ERROR' | 'QUERY_ERROR' | 'NO_RECORDS' | 'FIPS_MISSING'
  cdcInternalPopulation?: number  // totalpop18plus from CDC record (cross-check vs Census)
}

// ──────────────────────────────────────────────────────────────────────────────
// Measure definitions — verified in i46a-9kgh schema (2025 release)
// Denominator is all adults 18+ unless marked 'conditional'.
// Primary PT measures are listed first — they receive higher weight in scoring.
// ──────────────────────────────────────────────────────────────────────────────
export const MEASURES = [
  // PT-primary (musculoskeletal / mobility / activity)
  { id: 'ARTHRITIS', label: 'Arthritis',              denominator: 'adults18plus' as const },
  { id: 'MOBILITY',  label: 'Mobility Disability',    denominator: 'adults18plus' as const },
  { id: 'LPA',       label: 'Physical Inactivity',    denominator: 'adults18plus' as const },
  { id: 'OBESITY',   label: 'Obesity',                denominator: 'adults18plus' as const },
  { id: 'STROKE',    label: 'Stroke',                 denominator: 'adults18plus' as const },
  // PT-secondary (comorbidity / cardiovascular / metabolic)
  { id: 'BPHIGH',    label: 'High Blood Pressure',    denominator: 'adults18plus' as const },
  { id: 'DIABETES',  label: 'Diabetes',               denominator: 'adults18plus' as const },
  { id: 'DEPRESSION',label: 'Depression',             denominator: 'adults18plus' as const },
  { id: 'COPD',      label: 'COPD',                   denominator: 'adults18plus' as const },
  { id: 'CHD',       label: 'Coronary Heart Disease', denominator: 'adults18plus' as const },
  { id: 'CASTHMA',   label: 'Asthma',                 denominator: 'adults18plus' as const },
  // Excluded: BPMED — denominator is adults WITH hypertension, not all adults 18+
  //           CSMOKING — low PT relevance
]

type CDCRow = Record<string, string | number>

// ──────────────────────────────────────────────────────────────────────────────
// County dataset (i46a-9kgh) — confirmed schema via /api/views/i46a-9kgh.json
// One wide row per county. Location field: countyfips (text, 5-digit FIPS).
// ──────────────────────────────────────────────────────────────────────────────
async function fetchCountyRow(stateFips: string, countyFips: string): Promise<{
  row: CDCRow; queryStatus: 'SUCCESS' | 'API_ERROR' | 'QUERY_ERROR' | 'NO_RECORDS'
}> {
  const fips5 = stateFips.padStart(2, '0') + countyFips.padStart(3, '0')

  // [CDC TEST] log required by acceptance criteria
  const endpoint = 'https://data.cdc.gov/resource/i46a-9kgh.json'
  const url = `${endpoint}?countyfips=${fips5}&$limit=1`
  console.log('\n[CDC TEST]')
  console.log(`  endpoint=${endpoint}`)
  console.log(`  datasetId=i46a-9kgh`)
  console.log(`  locationField=countyfips`)
  console.log(`  requestedFips=${fips5}`)

  try {
    const res = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(12000) })
    const httpStatus = res.status
    console.log(`  HTTP status=${httpStatus}`)

    if (!res.ok) {
      const body = await res.text()
      console.log(`  ERROR body: ${body.slice(0, 400)}`)
      console.log(`  queryStatus=QUERY_ERROR\n`)
      return { row: {}, queryStatus: 'QUERY_ERROR' }
    }

    const rows: CDCRow[] = await res.json()
    console.log(`  recordsReturned=${rows.length}\n`)

    if (rows.length === 0) return { row: {}, queryStatus: 'NO_RECORDS' }

    const row = rows[0]
    // Log raw PT measures
    console.log('[CDC] Raw Forsyth County record (PT measures):')
    for (const m of MEASURES) {
      const crude = row[`${m.id.toLowerCase()}_crudeprev`]
      const adj   = row[`${m.id.toLowerCase()}_adjprev`]
      console.log(`  ${m.id.padEnd(12)} crude=${crude}  adj=${adj}`)
    }
    console.log(`  totalpop18plus=${row['totalpop18plus']}  totalpopulation=${row['totalpopulation']}`)
    return { row, queryStatus: 'SUCCESS' }
  } catch (e: unknown) {
    const isTimeout = e instanceof Error && e.name === 'TimeoutError'
    console.log(`  queryStatus=${isTimeout ? 'API_ERROR' : 'API_ERROR'} (${String(e)})\n`)
    return { row: {}, queryStatus: 'API_ERROR' }
  }
}

// ──────────────────────────────────────────────────────────────────────────────
// City dataset (swc5-untb) — confirmed schema via /api/views/swc5-untb.json
// Long format (one row per measure). Location field: locationname (text).
// datavaluetypeid: "CrdPrv" = crude, "AgeAdj" = age-adjusted.
// ──────────────────────────────────────────────────────────────────────────────
async function fetchCityRows(city: string, state: string): Promise<{
  rows: CDCRow[]; queryStatus: 'SUCCESS' | 'API_ERROR' | 'QUERY_ERROR' | 'NO_RECORDS'
}> {
  const stateUp = state.toUpperCase()
  const cityEnc = encodeURIComponent(city)

  // Fetch both crude and age-adjusted rows in one call (no datavaluetypeid filter → all types returned)
  const url = `https://data.cdc.gov/resource/swc5-untb.json?locationname=${cityEnc}&stateabbr=${stateUp}&$limit=400`
  console.log('[CDC] City query (locationname):', url)

  try {
    const res = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(12000) })
    if (!res.ok) {
      const body = await res.text()
      console.log(`[CDC] City HTTP ${res.status}: ${body.slice(0, 300)}`)
      return { rows: [], queryStatus: res.status >= 500 ? 'API_ERROR' : 'QUERY_ERROR' }
    }
    const rows: CDCRow[] = await res.json()
    console.log(`[CDC] City rows: ${rows.length}`)
    if (rows.length > 0) {
      console.log(`  sample measureid=${rows[0]['measureid']}  datavaluetypeid=${rows[0]['datavaluetypeid']}`)
    }
    return { rows, queryStatus: rows.length > 0 ? 'SUCCESS' : 'NO_RECORDS' }
  } catch (e) {
    console.log('[CDC] City fetch error:', e)
    return { rows: [], queryStatus: 'API_ERROR' }
  }
}

// ──────────────────────────────────────────────────────────────────────────────
// Parse wide-format county row
// ──────────────────────────────────────────────────────────────────────────────
function parseCountyRow(row: CDCRow, adultPop: number): DiseasePrevalence[] {
  const results: DiseasePrevalence[] = []
  for (const m of MEASURES) {
    const crudeRaw = row[`${m.id.toLowerCase()}_crudeprev`]
    const adjRaw   = row[`${m.id.toLowerCase()}_adjprev`]
    if (crudeRaw == null || crudeRaw === '') continue
    const crudeRate = typeof crudeRaw === 'number' ? crudeRaw : parseFloat(String(crudeRaw))
    if (isNaN(crudeRate) || crudeRate <= 0) continue
    const adjRate  = adjRaw != null && adjRaw !== ''
      ? (typeof adjRaw === 'number' ? adjRaw : parseFloat(String(adjRaw)))
      : undefined
    const estimated = Math.round(adultPop * crudeRate / 100)
    const rounded   = Math.round(crudeRate * 10) / 10
    results.push({
      condition:               m.label,
      measureId:               m.id,
      crudePrevalence:         rounded,
      ageAdjustedPrevalence:   adjRate != null && !isNaN(adjRate) ? Math.round(adjRate * 10) / 10 : undefined,
      populationDenominator:   m.denominator,
      estimatedAffectedAdults: estimated,
      denominatorPopulation:   adultPop,  // CDC's own totalpop18plus (may differ from Census ACS)
      rate:  rounded,
      count: estimated,
    })
  }
  return results.sort((a, b) => b.crudePrevalence - a.crudePrevalence)
}

// ──────────────────────────────────────────────────────────────────────────────
// Parse long-format city rows (one row per measure × prevalence type)
// ──────────────────────────────────────────────────────────────────────────────
function parseCityRows(rows: CDCRow[], adultPop: number): DiseasePrevalence[] {
  // Index by measureid + datavaluetypeid
  const byMeasure: Record<string, { crude?: number; adj?: number }> = {}
  for (const row of rows) {
    const mid  = (row['measureid']        as string ?? '').toUpperCase()
    const type = (row['datavaluetypeid']  as string ?? '').toUpperCase()
    const val  = parseFloat(String(row['data_value'] ?? ''))
    if (isNaN(val) || val <= 0) continue
    if (!byMeasure[mid]) byMeasure[mid] = {}
    if (type === 'CRDPRV')  byMeasure[mid].crude = val
    if (type === 'AGEADJ')  byMeasure[mid].adj   = val
  }

  const results: DiseasePrevalence[] = []
  for (const m of MEASURES) {
    const entry = byMeasure[m.id]
    if (!entry?.crude) continue
    const crude    = Math.round(entry.crude * 10) / 10
    const adj      = entry.adj != null ? Math.round(entry.adj * 10) / 10 : undefined
    const estimated = Math.round(adultPop * crude / 100)
    results.push({
      condition:               m.label,
      measureId:               m.id,
      crudePrevalence:         crude,
      ageAdjustedPrevalence:   adj,
      populationDenominator:   m.denominator,
      estimatedAffectedAdults: estimated,
      denominatorPopulation:   adultPop,  // actual adult pop used (Census adultPopulation for city-level)
      rate:  crude,
      count: estimated,
    })
  }
  return results.sort((a, b) => b.crudePrevalence - a.crudePrevalence)
}

// ──────────────────────────────────────────────────────────────────────────────
// Main export
// ──────────────────────────────────────────────────────────────────────────────
export async function fetchDiseasePrevalence(
  city: string,
  state: string,
  totalPopulation: number,
  opts?: { stateFips?: string; countyFips?: string; adultPopulation?: number }
): Promise<DiseasePrevalenceResult> {
  if (!opts?.stateFips || !opts?.countyFips) {
    console.log('[CDC] FIPS missing — cannot query county data')
    return { conditions: [], cdcSource: 'none', geographicLevel: 'None', datasetUsed: 'none', measuresMatched: 0, queryStatus: 'FIPS_MISSING' }
  }

  // Use Census adult population when available; county dataset also provides totalpop18plus for cross-check
  const censusAdultPop = opts?.adultPopulation && opts.adultPopulation > 0
    ? opts.adultPopulation
    : Math.round(totalPopulation * 0.78)

  console.log(`[CDC] censusAdultPop=${censusAdultPop} (totalPop=${totalPopulation})`)

  // 1. Try city-level first (more specific geography)
  const { rows: cityRows, queryStatus: cityStatus } = await fetchCityRows(city, state)
  const cityConditions = parseCityRows(cityRows, censusAdultPop)
  if (cityConditions.length > 0) {
    console.log(`[CDC] Using city-level data: ${cityConditions.length} conditions from swc5-untb`)
    return {
      conditions:      cityConditions,
      cdcSource:       'city',
      geographicLevel: 'City',
      datasetUsed:     'swc5-untb',
      measuresMatched: cityConditions.length,
      queryStatus:     'SUCCESS',
    }
  }
  if (cityStatus === 'API_ERROR' || cityStatus === 'QUERY_ERROR') {
    console.log(`[CDC] City query failed (${cityStatus}) — skipping to county`)
  } else {
    console.log(`[CDC] City '${city}' not found in CDC PLACES — falling back to county`)
  }

  // 2. County fallback
  const { row: countyRow, queryStatus: countyStatus } = await fetchCountyRow(opts.stateFips, opts.countyFips)
  const fips5 = opts.stateFips.padStart(2,'0') + opts.countyFips.padStart(3,'0')

  if (countyStatus !== 'SUCCESS') {
    console.log(`[CDC] County query status=${countyStatus} for FIPS ${fips5}`)
    return {
      conditions: [], cdcSource: 'none', geographicLevel: 'None',
      datasetUsed: 'i46a-9kgh', measuresMatched: 0, queryStatus: countyStatus,
    }
  }

  // Use CDC's own totalpop18plus for denominator when Census adult pop differs significantly
  const cdcAdultPop   = Number(countyRow['totalpop18plus']) || 0
  const effectiveAdultPop = cdcAdultPop > 0 ? cdcAdultPop : censusAdultPop
  if (cdcAdultPop > 0 && Math.abs(cdcAdultPop - censusAdultPop) / censusAdultPop > 0.05) {
    console.log(`[CDC] Note: CDC totalpop18plus=${cdcAdultPop} differs >5% from Census adultPop=${censusAdultPop} — using CDC value`)
  }

  const countyConditions = parseCountyRow(countyRow, effectiveAdultPop)
  if (countyConditions.length === 0) {
    console.log('[CDC] County row found but no valid measures parsed')
    return {
      conditions: [], cdcSource: 'none', geographicLevel: 'None',
      datasetUsed: 'i46a-9kgh', measuresMatched: 0, queryStatus: 'NO_RECORDS',
    }
  }

  console.log(`[CDC] Using county-level data: ${countyConditions.length} conditions from i46a-9kgh`)
  return {
    conditions:             countyConditions,
    cdcSource:              'county',
    geographicLevel:        'County',
    datasetUsed:            'i46a-9kgh',
    measuresMatched:        countyConditions.length,
    queryStatus:            'SUCCESS',
    cdcInternalPopulation:  cdcAdultPop > 0 ? cdcAdultPop : undefined,
  }
}
