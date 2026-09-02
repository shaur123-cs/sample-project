// ============================================================
// MedSite Evaluator — Scoring Engine
// All scores are 0–10. Composite = Σ(score × weight).
// ============================================================

import type {
  ScoreCategory,
  CategoryScore,
  SCORE_WEIGHTS,
  AnalysisData,
  EvaluationInput,
} from '../types'
import { SCORE_WEIGHTS as WEIGHTS, SCORE_LABELS } from '../types'

// ── Individual Category Scorers ──────────────────────────────

function scoreMarketDemand(data: AnalysisData): Omit<CategoryScore, 'category' | 'weight' | 'weighted'> {
  // Use pre-computed specialty-aware detail if available (new system)
  if (data.marketDemandDetail) {
    const detail = data.marketDemandDetail
    return {
      label: SCORE_LABELS.marketDemand,
      score: detail.score,
      signals: [
        `Target population (${detail.targetAgeBands.join(', ')}): ${detail.targetPopulation.toLocaleString()} (${detail.targetPopulationPercent}% of county)`,
        detail.components.conditionBurden.available
          ? `Condition burden: ${detail.components.conditionBurden.value}% vs ${detail.components.conditionBurden.benchmark}% national (score ${detail.components.conditionBurden.score}/10)`
          : 'Condition data unavailable — scored on demographics only',
        `Confidence: ${detail.confidence.level} (${Math.round(detail.confidence.score * 100)}%)`,
      ],
    }
  }

  // Legacy fallback for saved evaluations without detail
  const d = data.demographics
  const popScore = Math.min(10, d.targetPopulation / 10_000)

  let prevalenceScore = 0
  let prevalenceWeight = 0.40
  if (d.diseasePrevalence.length > 0) {
    prevalenceScore = d.diseasePrevalence.reduce((acc, p) => acc + Math.min(2, p.rate / 5), 0)
  } else {
    prevalenceWeight = 0
  }

  const popWeight = 1 - prevalenceWeight
  const raw = popScore * popWeight + (prevalenceWeight > 0 ? Math.min(4, prevalenceScore) * prevalenceWeight : 0)
  return {
    label: SCORE_LABELS.marketDemand,
    score: Math.round(Math.min(10, raw) * 10) / 10,
    signals: [
      `Target population (45–74): ${d.targetPopulation.toLocaleString()}`,
      d.diseasePrevalence.length > 0
        ? `${d.diseasePrevalence.length} conditions via CDC PLACES`
        : 'No CDC PLACES data — scored on population only',
    ],
  }
}

function scoreCompetition(data: AnalysisData): Omit<CategoryScore, 'category' | 'weight' | 'weighted'> {
  const c = data.competition
  // Use directCount if available (new engine), otherwise fall back to all competitors (old saved results)
  const directCount = c.directCount ?? c.competitors.filter(comp => !comp.relationship || comp.relationship === 'DIRECT').length
  // saturationScore: 0=empty market, 10=extremely saturated
  // Site score is inverse: lower saturation = better site opportunity
  const satScore = 10 - (c.marketSaturationScore ?? Math.max(0, 10 - directCount * 1.5))
  const shareScore = Math.min(10, c.estimatedMarketShare / 5)
  const raw = satScore * 0.60 + shareScore * 0.40
  const score = Math.round(Math.min(10, Math.max(0, raw)) * 10) / 10

  return {
    label: SCORE_LABELS.competition,
    score,
    signals: [
      `${directCount} verified ${c.selectedSubtype ?? 'specialty'} competitor${directCount !== 1 ? 's' : ''} in trade area`,
      `Market saturation: ${(c.marketSaturationScore ?? 0).toFixed(1)}/10`,
      `Estimated Year 3 market share: ~${c.estimatedMarketShare}%`,
    ],
  }
}

function scoreReferralNetwork(data: AnalysisData): Omit<CategoryScore, 'category' | 'weight' | 'weighted'> {
  const r = data.referrals
  const physicianScore = Math.min(10, r.physiciansWithin5Miles / 5)
  const hospitalScore  = Math.min(10, r.nearbyHospitals.length * 2.5)
  const referralScore  = Math.min(10, r.estimatedMonthlyReferrals / 30)
  const raw = physicianScore * 0.40 + hospitalScore * 0.30 + referralScore * 0.30
  const score = Math.round(Math.min(10, raw) * 10) / 10

  return {
    label: SCORE_LABELS.referralNetwork,
    score,
    signals: [
      `${r.physiciansWithin5Miles} referring physicians within 5 miles`,
      `${r.nearbyHospitals.length} hospital${r.nearbyHospitals.length !== 1 ? 's' : ''} within 10 miles`,
      `Estimated ${r.estimatedMonthlyReferrals} monthly referrals`,
    ],
  }
}

function scoreFinancialViability(data: AnalysisData): Omit<CategoryScore, 'category' | 'weight' | 'weighted'> {
  const f = data.financial
  // NPV > 0 = good; normalize against target NPV of $2M
  const npvScore = f.npv > 0 ? Math.min(10, (f.npv / 2_000_000) * 8 + 2) : Math.max(0, 5 + (f.npv / 500_000))
  // IRR vs hurdle rate of 15%
  const irrScore = f.irr >= 15 ? Math.min(10, 5 + (f.irr - 15) * 0.25) : Math.max(0, f.irr / 3)
  // Payback: 5 years = 7, each year shorter = +0.5
  const paybackScore = Math.min(10, Math.max(0, 7 + (5 - f.paybackYears) * 0.5))
  const raw = npvScore * 0.40 + irrScore * 0.35 + paybackScore * 0.25
  const score = Math.round(Math.min(10, raw) * 10) / 10

  return {
    label: SCORE_LABELS.financialViability,
    score,
    signals: [
      `NPV: $${(f.npv / 1_000).toFixed(0)}K at 10% discount rate`,
      `IRR: ${f.irr.toFixed(1)}% (hurdle rate: 15%)`,
      `Payback period: ${f.paybackYears.toFixed(1)} years`,
    ],
  }
}

function scoreSiteAccess(data: AnalysisData): Omit<CategoryScore, 'category' | 'weight' | 'weighted'> {
  const sa = data.siteAccess
  if (!sa) {
    return { label: SCORE_LABELS.siteAccess, score: 7.2, signals: ['Site access data not available — using default score'] }
  }
  const trafficScore  = sa.trafficScore
  const transitScore  = Math.min(10, sa.transitStopsNearby * 2.5)
  const parkingScore  = Math.min(10, sa.parkingLotsNearby * 2)
  const amenityScore  = Math.min(10, sa.nearbyAmenities.length * 1.2)
  const raw = trafficScore * 0.45 + sa.visibilityScore * 0.25 + transitScore * 0.15 + Math.max(parkingScore, amenityScore) * 0.15
  const score = Math.round(Math.min(10, raw) * 10) / 10
  return {
    label: SCORE_LABELS.siteAccess,
    score,
    signals: [
      `${sa.roadType} — est. ${sa.estimatedDailyTraffic.toLocaleString()} ADT`,
      `${sa.transitStopsNearby} transit stop${sa.transitStopsNearby !== 1 ? 's' : ''} within 0.5 mi`,
      `${sa.nearbyAmenities.length} nearby amenities (pharmacy, lab, etc.)`,
    ],
  }
}

function scoreWorkforce(data: AnalysisData): Omit<CategoryScore, 'category' | 'weight' | 'weighted'> {
  const w = data.workforce
  const supplyScore  = Math.min(10, w.supplyDemandRatio * 10)
  const growthScore  = Math.min(10, w.healthcareJobGrowth * 1.5)
  const raw = supplyScore * 0.60 + growthScore * 0.40
  const score = Math.round(Math.min(10, raw) * 10) / 10

  return {
    label: SCORE_LABELS.workforce,
    score,
    signals: [
      `${w.availableMDs} MDs / ${w.availableRNs} RNs in metro area`,
      `Supply/demand ratio: ${w.supplyDemandRatio.toFixed(2)}`,
      `Healthcare job growth: ${w.healthcareJobGrowth}% (5-yr forecast)`,
    ],
  }
}

function scoreRegulatory(data: AnalysisData): Omit<CategoryScore, 'category' | 'weight' | 'weighted'> {
  const r = data.regulatory
  const complexityPenalty = r.licensingComplexity === 'Low' ? 0 : r.licensingComplexity === 'Moderate' ? 1.5 : 3
  const conPenalty = r.certificateOfNeed ? 2 : 0
  const timelinePenalty = Math.max(0, (r.estimatedDaysToOpen - 90) / 60)
  const raw = 10 - complexityPenalty - conPenalty - timelinePenalty
  const score = Math.round(Math.max(0, Math.min(10, raw)) * 10) / 10

  return {
    label: SCORE_LABELS.regulatory,
    score,
    signals: [
      `Licensing complexity: ${r.licensingComplexity}`,
      `CON requirement: ${r.certificateOfNeed ? 'Yes' : 'No'}`,
      `Est. days to licensure: ${r.estimatedDaysToOpen}`,
    ],
  }
}

function scorePayorMix(data: AnalysisData): Omit<CategoryScore, 'category' | 'weight' | 'weighted'> {
  const p = data.payor
  // Higher commercial rate → better reimbursement
  const commercialScore = Math.min(10, p.commercialRate / 8)
  const blendedScore    = Math.min(10, p.blendedReimbursementRate / 10)
  const raw = commercialScore * 0.60 + blendedScore * 0.40
  const score = Math.round(Math.min(10, raw) * 10) / 10

  return {
    label: SCORE_LABELS.payorMix,
    score,
    signals: [
      `Commercial insurance: ${p.commercialRate}% of volume`,
      `Medicare: ${p.medicareRate}% | Medicaid: ${p.medicaidRate}%`,
      `Blended reimbursement index: ${p.blendedReimbursementRate}/10`,
    ],
  }
}

// ── Composite Scorer ─────────────────────────────────────────

export function computeScores(data: AnalysisData): CategoryScore[] {
  const scorers: Array<[ScoreCategory, (d: AnalysisData) => Omit<CategoryScore, 'category' | 'weight' | 'weighted'>]> = [
    ['marketDemand',      scoreMarketDemand],
    ['competition',       scoreCompetition],
    ['referralNetwork',   scoreReferralNetwork],
    ['financialViability',scoreFinancialViability],
    ['siteAccess',        scoreSiteAccess],
    ['workforce',         scoreWorkforce],
    ['regulatory',        scoreRegulatory],
    ['payorMix',          scorePayorMix],
  ]

  return scorers.map(([category, fn]) => {
    const weight = WEIGHTS[category]
    const partial = fn(data)
    return {
      ...partial,
      category,
      weight,
      weighted: Math.round(partial.score * weight * 100) / 100,
    }
  })
}

export function computeComposite(scores: CategoryScore[]): number {
  const sum = scores.reduce((acc, s) => acc + s.weighted, 0)
  return Math.round(sum * 10) / 10
}
