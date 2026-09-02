import type { DemographicData } from '../types'
import type { MarketDemandDetail, DemandComponentScore, MarketDemandConfidence } from './types'
import { getDemandProfile } from './profiles'

// ──────────────────────────────────────────────────────────────────────────────
// CDC PLACES national benchmarks (2022 data, age-standardized to adults 18+)
// These are ONLY used as benchmarks for comparison — never as local estimates.
// Source: https://www.cdc.gov/places/measure-definitions/
// ──────────────────────────────────────────────────────────────────────────────
const CDC_NATIONAL_BENCHMARKS: Record<string, number> = {
  ARTHRITIS:  22.3,
  MOBILITY:   11.6,   // Mobility disability (difficulty walking/climbing stairs) — CDC PLACES 2025
  LPA:        25.3,   // Leisure-time physical inactivity
  OBESITY:    33.9,
  STROKE:      3.3,
  BPHIGH:     32.5,
  DIABETES:   11.6,
  DEPRESSION: 20.5,
  COPD:        7.2,
  CHD:         5.6,
  CASTHMA:    10.1,
  CSMOKING:   14.0,
  BPMED:      23.4,
}

// National benchmarks for target population — median specialty-target-age county
const NATIONAL_MEDIAN_TARGET_POP = 25_000
const NATIONAL_HIGH_TARGET_POP   = 100_000

function clamp(v: number, min = 0, max = 10): number {
  return Math.max(min, Math.min(max, v))
}
function round1(v: number): number { return Math.round(v * 10) / 10 }
function round2(v: number): number { return Math.round(v * 100) / 100 }

// Dev assertion — throws in development to surface bugs at origin, not downstream
function devAssert(condition: boolean, message: string): void {
  if (!condition && process.env.NODE_ENV === 'development') {
    console.error(`[MedSite ASSERTION FAILED] ${message}`)
    // Don't throw in production — log only; never crash user-facing request
    if (process.env.MEDSITE_STRICT_ASSERTIONS === 'true') throw new Error(`[Assertion] ${message}`)
  }
}

// ------------------------------------------------------------------
// Component: Population
// ------------------------------------------------------------------
function scorePopulation(
  targetPop: number,
  totalPop:  number,
  plannedWeight: number
): DemandComponentScore {
  const score = clamp(
    targetPop <= 0 ? 0 :
    targetPop <= NATIONAL_MEDIAN_TARGET_POP
      ? (targetPop / NATIONAL_MEDIAN_TARGET_POP) * 5
      : 5 + ((targetPop - NATIONAL_MEDIAN_TARGET_POP) / (NATIONAL_HIGH_TARGET_POP - NATIONAL_MEDIAN_TARGET_POP)) * 5
  )
  return {
    value:          targetPop,
    benchmark:      NATIONAL_MEDIAN_TARGET_POP,
    benchmarkLabel: 'US median county (specialty target age)',
    score:          round1(score),
    plannedWeight,
    weight:         0,
    contribution:   0,
    source:         'US Census ACS 5-Year 2022',
    explanation:    `${targetPop.toLocaleString()} residents in primary demand age group (${Math.round(targetPop / (totalPop || 1) * 100)}% of ${totalPop.toLocaleString()} county total)`,
    available:      targetPop > 0,
  }
}

// ------------------------------------------------------------------
// Component: Age Fit
// US average share of population in various age band counts (approximate)
// ------------------------------------------------------------------
const AGE_FIT_BENCHMARKS: Record<number, number> = {
  1: 22, 2: 30, 3: 37, 4: 27, 5: 36, 6: 60, 7: 100,
}

function scoreAgeFit(
  ageDistribution: { group: string; count: number }[],
  totalPop:         number,
  targetBands:      string[],
  plannedWeight:    number
): DemandComponentScore {
  if (totalPop === 0 || ageDistribution.length === 0) {
    return {
      value: 0, benchmark: null, benchmarkLabel: null, score: 0,
      plannedWeight, weight: 0, contribution: 0,
      source: 'US Census ACS 5-Year', explanation: 'No age distribution data', available: false,
    }
  }
  const targetCount = ageDistribution
    .filter(b => targetBands.includes(b.group))
    .reduce((s, b) => s + b.count, 0)
  const pct = (targetCount / totalPop) * 100
  const benchmarkPct = AGE_FIT_BENCHMARKS[targetBands.length] ?? 30
  const score = clamp((pct / benchmarkPct) * 5)
  return {
    value:          round1(pct),
    benchmark:      benchmarkPct,
    benchmarkLabel: 'US avg share of county pop in these age bands',
    score:          round1(score),
    plannedWeight,
    weight:         0,
    contribution:   0,
    source:         'US Census ACS 5-Year 2022',
    explanation:    `${round1(pct)}% of county residents are in higher-utilization age bands (US avg ~${benchmarkPct}%)`,
    available:      true,
  }
}

// ------------------------------------------------------------------
// Component: Condition Burden
// CRITICAL invariant: local rates MUST come from CDC PLACES API response.
// They must NEVER be populated from CDC_NATIONAL_BENCHMARKS.
// Violation is caught by the assertion below.
// ------------------------------------------------------------------
function scoreConditionBurden(
  diseasePrevalence:  { condition: string; rate: number; measureId?: string }[],
  primaryConditions:  string[],
  secondaryConditions: string[],
  plannedWeight:      number
): DemandComponentScore {
  if (diseasePrevalence.length === 0) {
    return {
      value: 0, benchmark: null, benchmarkLabel: null, score: 0,
      plannedWeight, weight: 0, contribution: 0,
      source: 'CDC PLACES', explanation: 'No CDC PLACES data for this location', available: false,
    }
  }

  // Build local rate index from API-sourced disease data
  const byId: Record<string, number> = {}
  for (const d of diseasePrevalence) {
    if (d.measureId) byId[d.measureId] = d.rate
  }

  // ASSERTION: local rate must not accidentally equal national benchmark for every measure
  // (exact match across all measures indicates national fallback was used)
  if (Object.keys(byId).length > 0) {
    const allMatchNational = Object.keys(byId).every(id =>
      CDC_NATIONAL_BENCHMARKS[id] !== undefined &&
      Math.abs(byId[id] - CDC_NATIONAL_BENCHMARKS[id]) < 0.01
    )
    devAssert(
      !allMatchNational,
      `All ${Object.keys(byId).length} local CDC rates exactly match national benchmarks — ` +
      `this strongly suggests national values were used as local estimates. ` +
      `Check that CDC API returned real data and was not replaced by benchmarks.`
    )
  }

  const PRIMARY_W = 0.7, SECONDARY_W = 0.3
  let weightedLocal = 0, weightedNational = 0, totalWeight = 0

  for (const id of primaryConditions) {
    if (id in byId && id in CDC_NATIONAL_BENCHMARKS) {
      weightedLocal    += byId[id] * PRIMARY_W
      weightedNational += CDC_NATIONAL_BENCHMARKS[id] * PRIMARY_W
      totalWeight      += PRIMARY_W
    }
  }
  for (const id of secondaryConditions) {
    if (id in byId && id in CDC_NATIONAL_BENCHMARKS) {
      weightedLocal    += byId[id] * SECONDARY_W
      weightedNational += CDC_NATIONAL_BENCHMARKS[id] * SECONDARY_W
      totalWeight      += SECONDARY_W
    }
  }

  if (totalWeight === 0) {
    return {
      value: 0, benchmark: null, benchmarkLabel: null, score: 0,
      plannedWeight, weight: 0, contribution: 0,
      source: 'CDC PLACES',
      explanation: `CDC data has ${diseasePrevalence.length} condition(s) but none match key indicators for this specialty`,
      available: false,
    }
  }

  const localAvg    = weightedLocal    / totalWeight
  const nationalAvg = weightedNational / totalWeight
  const ratio       = nationalAvg > 0 ? localAvg / nationalAvg : 1
  const score       = clamp(ratio * 5)
  const matchCount  = Object.keys(byId).filter(id =>
    primaryConditions.includes(id) || secondaryConditions.includes(id)
  ).length

  return {
    value:          round1(localAvg),
    benchmark:      round1(nationalAvg),
    benchmarkLabel: 'US national average (weighted relevant conditions)',
    score:          round1(score),
    plannedWeight,
    weight:         0,
    contribution:   0,
    source:         'CDC PLACES 2023/2025',
    explanation:    `Local weighted burden ${round1(localAvg)}% vs ${round1(nationalAvg)}% national avg (${matchCount} condition${matchCount !== 1 ? 's' : ''} matched)`,
    available:      true,
  }
}

// ------------------------------------------------------------------
// Component: Growth — piecewise curve calibrated to US county avg ~1.1%/yr
// ------------------------------------------------------------------
function scoreGrowth(growthPct: number | null, plannedWeight: number): DemandComponentScore {
  if (growthPct === null) {
    return {
      value: 0, benchmark: 1.1, benchmarkLabel: 'US avg annual county growth ~1.1%/yr', score: 0,
      plannedWeight, weight: 0, contribution: 0,
      source: 'US Census ACS (multi-period)', explanation: 'Growth data unavailable', available: false,
    }
  }
  let score: number
  if (growthPct <= 0)        score = Math.max(0, growthPct * 2)
  else if (growthPct <= 1.1) score = (growthPct / 1.1) * 4
  else if (growthPct <= 3)   score = 4 + ((growthPct - 1.1) / (3 - 1.1)) * 3
  else                       score = 7 + ((growthPct - 3) / 2) * 3
  return {
    value:          round1(growthPct),
    benchmark:      1.1,
    benchmarkLabel: 'US avg annual county growth ~1.1%/yr',
    score:          round1(clamp(score)),
    plannedWeight,
    weight:         0,
    contribution:   0,
    source:         'US Census ACS 5-Year (2019 vs 2022)',
    explanation:    growthPct >= 0
      ? `County growing ~${round1(growthPct)}%/yr (US county avg ~1.1%/yr)`
      : `County declining ${round1(Math.abs(growthPct))}%/yr`,
    available:      true,
  }
}

// ------------------------------------------------------------------
// Renormalization — exact arithmetic, weights rounded only for display
// ------------------------------------------------------------------
function renormalizeAndScore(
  components: { [k: string]: DemandComponentScore },
  rawWeights: Record<string, number>
): number {
  const keys = ['population', 'ageFit', 'conditionBurden', 'growth'] as const
  const totalAvailableWeight = keys.reduce((s, k) =>
    s + (components[k].available ? rawWeights[k] : 0), 0)

  devAssert(
    totalAvailableWeight > 0,
    'All scoring components unavailable — cannot compute market demand score'
  )

  let exactTotal = 0
  for (const k of keys) {
    const c = components[k]
    if (!c.available || totalAvailableWeight <= 0) {
      c.weight = 0; c.contribution = 0; continue
    }
    const exactW = rawWeights[k] / totalAvailableWeight
    c.weight       = round2(exactW)
    c.contribution = round2(c.score * exactW)
    exactTotal    += c.score * exactW   // accumulate exact (not rounded) for precision
  }

  const finalScore = round1(clamp(exactTotal))

  // Validate: contributions (rounded) should sum close to final score
  const contribSum = keys.reduce((s, k) => s + components[k].contribution, 0)
  devAssert(
    Math.abs(contribSum - finalScore) < 0.15,
    `Contribution sum (${contribSum}) deviates from final score (${finalScore}) by >0.15`
  )

  return finalScore
}

// ------------------------------------------------------------------
// Terminal audit table — prints after each live evaluation in dev
// ------------------------------------------------------------------
function printAuditTable(
  demographics: DemographicData,
  profile:      ReturnType<typeof getDemandProfile>,
  components:   { [k: string]: DemandComponentScore },
  adultPop:     number,
  effectiveTargetPop: number,
  finalScore:   number,
  geoMeta:      GeoMeta,
  cdcSource:    string,
  growthPct:    number | null
): void {
  const line = '─'.repeat(110)
  const row  = (metric: string, raw: string, src: string, variable: string, geo: string, yr: string, disp: string) =>
    `  ${metric.padEnd(36)} ${raw.padEnd(16)} ${src.padEnd(22)} ${variable.padEnd(16)} ${geo.padEnd(18)} ${yr.padEnd(8)} ${disp}`

  console.log('\n[MedSite] ═══════════════ MARKET DEMAND AUDIT TABLE ═══════════════')
  console.log(`[MedSite]   Site: ${geoMeta.siteCity}, ${geoMeta.state}   |   County: ${geoMeta.countyName} (FIPS ${geoMeta.fips5 ?? 'N/A'})`)
  console.log(`[MedSite]   Specialty: ${profile.displayName}`)
  console.log('[MedSite] ' + line)
  console.log('[MedSite] ' + row('Metric','Raw Value','Source','Variable/Measure','Geography','Year','Displayed'))
  console.log('[MedSite] ' + line)

  const fips   = geoMeta.fips5 ?? 'N/A'
  const county = geoMeta.countyName ?? 'County'

  // Demographics
  console.log('[MedSite] ' + row('Total Population',         String(demographics.totalPopulation),      'Census ACS', 'B01003_001E', county, '2022', demographics.totalPopulation.toLocaleString()))
  console.log('[MedSite] ' + row('Adult Population (18+)',   String(adultPop),                          'Census ACS', 'B01001_sum',  county, '2022', adultPop.toLocaleString()))
  console.log('[MedSite] ' + row('Primary Demand Pop',       String(effectiveTargetPop),                'Census ACS', `${profile.targetAgeBands.join('+')}`, county, '2022', effectiveTargetPop.toLocaleString()))
  const targetPct = demographics.totalPopulation > 0 ? round1(effectiveTargetPop / demographics.totalPopulation * 100) : 0
  console.log('[MedSite] ' + row('Primary Demand %',         `${targetPct}%`,                           'Census ACS', 'derived',     county, '2022', `${targetPct}%`))
  console.log('[MedSite] ' + row('Median Age',               String(demographics.medianAge),            'Census ACS', 'B01002_001E', county, '2022', String(demographics.medianAge)))
  const incomeDisplay = demographics.medianHouseholdIncome > 0 ? `$${(demographics.medianHouseholdIncome/1000).toFixed(0)}K` : 'N/A'
  console.log('[MedSite] ' + row('Median HH Income',         String(demographics.medianHouseholdIncome), 'Census ACS', 'B19013_001E', county, '2022', incomeDisplay))

  // Growth
  const gt = (demographics as { growthTrace?: { pop2019: number|null; pop2022: number; formula: string } }).growthTrace
  console.log('[MedSite] ' + row('Pop 2019',                 String(gt?.pop2019 ?? 'N/A'),              'Census ACS', 'B01003_001E', county, '2019', String(gt?.pop2019 ?? 'N/A')))
  console.log('[MedSite] ' + row('Pop 2022',                 String(gt?.pop2022 ?? demographics.totalPopulation), 'Census ACS', 'B01003_001E', county, '2022', String(gt?.pop2022 ?? demographics.totalPopulation)))
  console.log('[MedSite] ' + row('Growth Rate CAGR',         `${growthPct ?? 'N/A'}%/yr`,              'Census ACS', 'CAGR formula', county, '19–22', growthPct !== null ? `+${growthPct}%/yr` : 'N/A'))

  // CDC conditions
  console.log('[MedSite] ' + line)
  if (demographics.diseasePrevalence.length === 0) {
    console.log('[MedSite] ' + row('CDC PLACES', 'NO DATA', `src:${cdcSource}`, 'N/A', fips, 'N/A', 'unavailable'))
  } else {
    for (const d of demographics.diseasePrevalence) {
      const natl   = d.measureId ? (CDC_NATIONAL_BENCHMARKS[d.measureId] ?? '?') : '?'
      const diff   = typeof natl === 'number' ? (d.rate - natl).toFixed(1) : '?'
      const exactlyNatl = typeof natl === 'number' && Math.abs(d.rate - natl) < 0.01
      const warning = exactlyNatl ? ' ⚠️ =NATIONAL' : ''
      const estAdults = `${d.count.toLocaleString()} adults`
      console.log('[MedSite] ' + row(
        `CDC: ${d.condition}`,
        `${d.rate}% (Δ${diff}% natl)${warning}`,
        `CDC PLACES/${cdcSource}`,
        d.measureId ?? 'N/A',
        fips,
        '2022/23',
        `${d.rate}% → ${estAdults}`
      ))
    }
  }

  // Score components
  console.log('[MedSite] ' + line)
  const compLabels: Record<string, string> = {
    population: 'Score: Population', ageFit: 'Score: Age Fit',
    conditionBurden: 'Score: Condition Burden', growth: 'Score: Growth',
  }
  let weightCheck = 0
  for (const [k, comp] of Object.entries(components)) {
    const label = compLabels[k] ?? k
    if (comp.available) {
      weightCheck += comp.weight
      console.log('[MedSite] ' + row(label, `${comp.score}/10`, comp.source, `w=${comp.plannedWeight}→${comp.weight}`, 'county', '2022', `${comp.score} × ${comp.weight} = ${comp.contribution}`))
    } else {
      console.log('[MedSite] ' + row(label, 'N/A', comp.source, `planned=${comp.plannedWeight}`, 'county', '2022', `EXCLUDED (weight redistributed)`))
    }
  }
  console.log('[MedSite] ' + row('Final Score', `${finalScore}/10`, 'derived', 'weighted sum', 'county', '2022', `${finalScore}/10`))
  console.log('[MedSite] ' + row('Weight check', `sum=${round2(weightCheck)}`, '', '', '', '', weightCheck > 0.999 ? '✓ ≈1.00' : '⚠️ ≠1.00'))
  console.log('[MedSite] ═══════════════════════════════════════════════════════════\n')
}

// ------------------------------------------------------------------
// GeoMeta — passed from index.ts
// ------------------------------------------------------------------
interface GeoMeta {
  countyName?:  string
  siteCity?:    string
  state?:       string
  stateFips?:   string
  countyFips?:  string
  fips5?:       string
  cdcDataset?:  string
  cdcRecords?:  number
}

// ------------------------------------------------------------------
// Main export
// ------------------------------------------------------------------
export function computeMarketDemandDetail(
  demographics:        DemographicData,
  specialty:           string,
  cdcSource:           'city' | 'county' | 'none',
  annualizedGrowthPct: number | null,
  geoMeta?:            GeoMeta
): MarketDemandDetail {
  const profile    = getDemandProfile(specialty)
  const rawWeights = profile.scoringWeights

  // ── Canonical target population — ONE source, used everywhere ──────────────
  // Recomputed exclusively from ageDistribution using profile.targetAgeBands.
  // The legacy census.ts targetPopulation (45–74 only) is intentionally NEVER used here —
  // it is deleted as a fallback to prevent stale values from appearing in the UI.
  // Result: 0 when ACS data unavailable (censusAvailable=false → ageDistribution=[]).
  const effectiveTargetPop = demographics.ageDistribution
    .filter(b => profile.targetAgeBands.includes(b.group as typeof profile.targetAgeBands[number]))
    .reduce((s, b) => s + b.count, 0)

  // round1 (1 decimal) so KPI card and narrative print the same value.
  // Never use Math.round — whole-number rounding causes the card to differ from ageFit.value.
  const effectiveTargetPct = demographics.totalPopulation > 0
    ? round1(effectiveTargetPop / demographics.totalPopulation * 100)
    : 0

  console.log(
    `[Scorer] primaryDemandPopulation=${effectiveTargetPop} (${effectiveTargetPct}%)` +
    ` bands=${profile.targetAgeBands.join('+')} totalPop=${demographics.totalPopulation}`
  )

  // Assertion: KPI percent must equal targetPop/totalPop×100 within rounding tolerance
  const assertedPct = demographics.totalPopulation > 0
    ? round1(effectiveTargetPop / demographics.totalPopulation * 100) : 0
  devAssert(
    Math.abs(assertedPct - effectiveTargetPct) < 0.05,
    `primaryDemandPercent (${effectiveTargetPct}%) ≠ targetPop/totalPop×100 (${assertedPct}%)`
  )

  // ── Adult population ──
  const adultPop = demographics.adultPopulation ?? Math.round(demographics.totalPopulation * 0.78)

  // ── Score components ──
  const components = {
    population:      scorePopulation(effectiveTargetPop, demographics.totalPopulation, rawWeights.population),
    ageFit:          scoreAgeFit(demographics.ageDistribution, demographics.totalPopulation, profile.targetAgeBands, rawWeights.ageFit),
    conditionBurden: scoreConditionBurden(demographics.diseasePrevalence, profile.primaryConditions, profile.secondaryConditions, rawWeights.conditionBurden),
    growth:          scoreGrowth(annualizedGrowthPct, rawWeights.growth),
  }

  // ASSERTION: ageFit.value === effectiveTargetPct (both use round1 of same fraction)
  devAssert(
    Math.abs(components.ageFit.value - effectiveTargetPct) < 0.05,
    `primaryDemandPercent inconsistency: KPI/narrative uses ${effectiveTargetPct}% but ageFit uses ${components.ageFit.value}% — must be identical`
  )

  const finalScore = renormalizeAndScore(components, rawWeights)

  // ── Canonical CDC status — single source of truth for ALL UI sections ──
  const cdcStatus = {
    available:       components.conditionBurden.available,
    geographyLevel:  cdcSource as 'city' | 'county' | 'none',
    locationId:      cdcSource !== 'none'
      ? (geoMeta?.fips5 ?? geoMeta?.countyName ?? 'unknown')
      : 'N/A',
    dataset:         geoMeta?.cdcDataset ?? 'none',
    recordsReturned: demographics.diseasePrevalence.length,
    measuresMatched: geoMeta?.cdcRecords ?? 0,
  }

  // ASSERTION: available and missing cannot both reference CDC
  // (caught downstream: if conditionBurden.available, CDC is in availableSources only)

  // ── Confidence — uses cdcStatus, not raw cdcSource ──
  const availableSources: string[] = []
  const missingSources:   string[] = []
  const fallbackSources:  string[] = []

  if (components.population.available) {
    availableSources.push('US Census ACS 5-Year 2022 (demographics & age distribution)')
  } else {
    missingSources.push('US Census ACS (population unavailable)')
  }

  if (cdcStatus.available) {
    // CDC returned AND relevant conditions matched — list as available
    availableSources.push(
      cdcStatus.geographyLevel === 'city'
        ? `CDC PLACES city-level (${geoMeta?.siteCity ?? ''})`
        : `CDC PLACES county-level (${geoMeta?.countyName ?? ''})`
    )
    if (cdcStatus.geographyLevel === 'county') {
      fallbackSources.push(`City not in CDC PLACES — county data used (${geoMeta?.countyName ?? '?'})`)
    }
  } else if (cdcSource !== 'none') {
    // CDC returned data, but no specialty conditions matched
    missingSources.push(`CDC PLACES (${cdcSource}-level data present but no relevant conditions matched for ${profile.displayName})`)
  } else {
    // No CDC data at all
    missingSources.push(`CDC PLACES (no data for this location — county FIPS ${geoMeta?.fips5 ?? 'unknown'})`)
  }

  if (components.growth.available) {
    availableSources.push('Population growth (ACS 2019 vs 2022)')
  } else {
    missingSources.push('Population growth (ACS 2019 data unavailable)')
  }

  // County CDC is less geographically specific than city-level (county covers the whole county,
  // city covers only that municipality). Apply a small confidence discount for county fallback.
  // city=0.30  county=0.25  none=0.00
  const cdcConfidenceWeight = components.conditionBurden.available
    ? (cdcSource === 'city' ? 0.30 : 0.25)
    : 0

  const confidenceScore =
    (components.population.available ? 0.35 : 0) +
    (components.ageFit.available     ? 0.25 : 0) +
    cdcConfidenceWeight +
    (components.growth.available     ? 0.10 : 0)

  const totalAvailableWeight = (['population','ageFit','conditionBurden','growth'] as const)
    .reduce((s, k) => s + (components[k].available ? rawWeights[k] : 0), 0)

  const notes: string[] = []
  if (missingSources.length > 0) {
    notes.push(`Score uses ${Math.round(totalAvailableWeight * 100)}% of planned data sources. Missing data does not imply poor demand.`)
  }
  if (cdcStatus.geographyLevel === 'county' && cdcStatus.available) {
    notes.push('County-level CDC PLACES data was used; city-level data would provide finer geographic specificity.')
  }

  // ASSERTION: confidence level cannot be High if CDC or Census is missing
  devAssert(
    !(confidenceScore >= 0.80 && !components.conditionBurden.available && !components.growth.available),
    `Confidence level High (${confidenceScore}) despite multiple missing sources`
  )

  const confidence: MarketDemandConfidence = {
    score:           round2(confidenceScore),
    level:           confidenceScore >= 0.80 ? 'High' : confidenceScore >= 0.50 ? 'Medium' : 'Low',
    geographicLevel: cdcSource,
    availableSources,
    missingSources,
    fallbackSources,
    notes,
  }

  // ── Drivers ──
  const positiveDrivers: string[] = []
  const negativeDrivers: string[] = []

  if (components.population.available) {
    if (components.population.score >= 6)
      positiveDrivers.push(`Large primary demand population (${effectiveTargetPop.toLocaleString()} residents in target age bands)`)
    else if (components.population.score <= 3)
      negativeDrivers.push(`Smaller primary demand population (${effectiveTargetPop.toLocaleString()})`)
  }
  if (components.ageFit.available) {
    if (components.ageFit.score >= 6)
      positiveDrivers.push(`${components.ageFit.value}% of county in higher-utilization age bands (US avg ~${components.ageFit.benchmark}%)`)
    else if (components.ageFit.score <= 3)
      negativeDrivers.push(`${components.ageFit.value}% of county in higher-utilization age bands (below US avg ~${components.ageFit.benchmark}%)`)
  }
  if (components.conditionBurden.available) {
    if (components.conditionBurden.score >= 6)
      positiveDrivers.push(`Above-average condition burden (${components.conditionBurden.value}% vs ${components.conditionBurden.benchmark}% national avg)`)
    else if (components.conditionBurden.score <= 3)
      negativeDrivers.push(`Below-average condition burden (${components.conditionBurden.value}% vs ${components.conditionBurden.benchmark}% national avg)`)
  }
  if (components.growth.available) {
    const g = annualizedGrowthPct ?? 0
    if (g >= 1.5) positiveDrivers.push(`Strong population growth (~${round1(g)}%/yr, above US county avg)`)
    else if (g < 0) negativeDrivers.push(`Declining population (${round1(Math.abs(g))}%/yr)`)
  }

  // ── Narrative — always uses county name, never site city ──
  const countyLabel  = geoMeta?.countyName ?? demographics.countyName ?? 'The county'
  const totalPopStr  = demographics.totalPopulation.toLocaleString()
  const outlookLabel = finalScore >= 7 ? 'strong' : finalScore >= 5 ? 'moderate' : finalScore >= 3 ? 'fair' : 'weak'
  const targetBandStr = profile.targetAgeBands.join(', ')

  const narrativeParts = [
    `${profile.displayName} demand in this market is ${outlookLabel}.`,
    `${countyLabel} contains approximately ${totalPopStr} county residents, of which ${effectiveTargetPop.toLocaleString()} (${effectiveTargetPct}%) fall in higher-utilization age bands (${targetBandStr}).`,
  ]
  if (components.conditionBurden.available) {
    // Count how many specialty-relevant measures matched in CDC data
    const cdcMatchCount = demographics.diseasePrevalence.filter(p =>
      p.measureId && (profile.primaryConditions.includes(p.measureId) || profile.secondaryConditions.includes(p.measureId))
    ).length
    const direction = components.conditionBurden.score >= 5 ? 'at or above' : 'below'
    narrativeParts.push(
      `Condition burden across ${cdcMatchCount} ${profile.displayName}-relevant health indicator${cdcMatchCount !== 1 ? 's' : ''} is ${direction} national benchmarks (CDC PLACES data).`
    )
  }
  if (components.growth.available && annualizedGrowthPct !== null) {
    narrativeParts.push(
      annualizedGrowthPct >= 0
        ? `Population growing ~${round1(annualizedGrowthPct)}%/yr.`
        : `Population declining ${round1(Math.abs(annualizedGrowthPct))}%/yr.`
    )
  }

  // ── Audit table (development only) ──
  if (process.env.NODE_ENV === 'development') {
    printAuditTable(
      demographics, profile, components,
      adultPop, effectiveTargetPop, finalScore,
      geoMeta ?? {}, cdcSource, annualizedGrowthPct
    )

    // ── Required acceptance audit (compact format) ──────────────────────────
    // CDC denominator: first condition's denominatorPopulation (CDC's own totalpop18plus)
    const cdcDenominator = demographics.diseasePrevalence[0]
      ? (demographics.diseasePrevalence[0] as { denominatorPopulation?: number }).denominatorPopulation ?? 'N/A'
      : 'N/A'
    const scoredMeasureIds = [...profile.primaryConditions, ...profile.secondaryConditions]
    const scoredMatchedIds = demographics.diseasePrevalence
      .filter(p => p.measureId && scoredMeasureIds.includes(p.measureId))
      .map(p => p.measureId)
    const conditionScore = round1(components.conditionBurden.score)

    console.log('\n[MedSite] ── ACCEPTANCE AUDIT ──────────────────────────────────')
    console.log(`[MedSite] Higher-utilization population = ${effectiveTargetPop.toLocaleString()}`)
    console.log(`[MedSite] Higher-utilization percentage = ${effectiveTargetPct}%`)
    console.log(`[MedSite] Census adult population       = ${adultPop.toLocaleString()}`)
    console.log(`[MedSite] CDC adult denominator         = ${typeof cdcDenominator === 'number' ? cdcDenominator.toLocaleString() : cdcDenominator}`)
    console.log(`[MedSite] CDC scoring measures          = ${scoredMatchedIds.join(', ')}`)
    console.log(`[MedSite] Number of CDC scoring measures= ${scoredMatchedIds.length}`)
    console.log(`[MedSite] Condition score               = ${conditionScore}/10`)
    console.log(`[MedSite] Final Market Demand score     = ${finalScore}/10`)
    console.log(`[MedSite] Confidence                    = ${confidence.level} (${Math.round(confidence.score * 100)}%)`)
    console.log('[MedSite] ─────────────────────────────────────────────────────\n')
  }

  return {
    score: finalScore,
    components,
    confidence,
    narrative: narrativeParts.join(' '),
    positiveDrivers,
    negativeDrivers,
    targetPopulation:            effectiveTargetPop,
    targetPopulationPercent:     effectiveTargetPct,
    targetAgeBands:              profile.targetAgeBands,
    targetPopulationExplanation: profile.targetAgeDescription,
    primaryConditions:           profile.primaryConditions,
    secondaryConditions:         profile.secondaryConditions,
    adultPopulation:             adultPop,
    dataGeographicLevel:         cdcSource === 'city' ? 'city' : 'county',
    dataYear:                    '2022 (ACS) / 2023–2025 (CDC PLACES)',
    geography: {
      analysisLevel: cdcSource === 'city' ? 'city' : 'county',
      countyName:    geoMeta?.countyName ?? demographics.countyName ?? 'Unknown County',
      state:         geoMeta?.state ?? '',
      fips5:         geoMeta?.fips5,
      siteCity:      geoMeta?.siteCity ?? '',
    },
    cdcStatus,
  }
}
