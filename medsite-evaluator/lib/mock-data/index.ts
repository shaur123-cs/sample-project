// ============================================================
// MedSite Evaluator — Mock / Demo Data
// Used when real API keys are not configured.
// All values are plausible but clearly labeled as demo data.
// ============================================================

import type { AnalysisData, EvaluationResult } from '../types'
import { computeScores, computeComposite } from '../scoring/engine'

export const MOCK_ANALYSIS_DATA: AnalysisData = {
  demographics: {
    totalPopulation:       284_750,
    adultPopulation:       222_105,  // ~78% of total (under-18 = 62,645)
    targetPopulation:       89_420,
    medianAge:              38.4,
    medianHouseholdIncome:  74_200,  // [DEMO] generic national-average value
    ageDistribution: [
      { group: '0–17',  count: 62_645 },
      { group: '18–34', count: 71_188 },
      { group: '35–44', count: 42_713 },
      { group: '45–54', count: 45_560 },
      { group: '55–64', count: 29_924 },
      { group: '65–74', count: 20_943 },
      { group: '75+',   count: 11_778 },
    ],
    // [DEMO] condition counts use adultPopulation (222,105) as denominator
    diseasePrevalence: [
      { condition: 'High Blood Pressure',  rate: 32.5, count: 72_184, measureId: 'BPHIGH'    },
      { condition: 'Obesity',              rate: 33.9, count: 75_294, measureId: 'OBESITY'   },
      { condition: 'Arthritis',            rate: 22.3, count: 49_529, measureId: 'ARTHRITIS' },
      { condition: 'Physical Inactivity',  rate: 25.3, count: 56_193, measureId: 'LPA'       },
      { condition: 'Diabetes',             rate: 11.6, count: 25_764, measureId: 'DIABETES'  },
    ],
    annualizedGrowthPct: 2.1,
    countyName: 'Demo County',
  },

  competition: {
    competitors: [
      { name: 'Austin Orthopedic Specialists', distance: 3.2, specialty: 'Orthopedic Surgery', rating: 4.3 },
      { name: "St. David's Bone & Joint",      distance: 5.8, specialty: 'Orthopedic Surgery', rating: 4.6 },
      { name: 'Capital Area Ortho',            distance: 7.1, specialty: 'Orthopedic Surgery', rating: 4.1 },
    ],
    marketSaturationScore: 7.5,
    estimatedMarketShare: 22,
  },

  referrals: {
    physiciansWithin5Miles: 47,
    physiciansWithin10Miles: 124,
    nearbyHospitals: [
      { name: "St. David’s Medical Center", distance: 2.1, beds: 348 },
      { name: 'Ascension Seton Medical Ctr',  distance: 3.7, beds: 412 },
    ],
    specialtyBreakdown: [
      { specialty: 'Primary Care / Family Med', count: 19 },
      { specialty: 'Internal Medicine',         count: 11 },
      { specialty: 'Sports Medicine',           count: 8 },
      { specialty: 'Rheumatology',              count: 5 },
      { specialty: 'Other',                     count: 4 },
    ],
    estimatedMonthlyReferrals: 180,
  },

  financial: {
    initialInvestment: 1_850_000,
    annualRevenue: 3_240_000,
    operatingMargin: 22.5,
    npv: 1_420_000,
    irr: 24.6,
    paybackYears: 3.8,
    breakEvenMonths: 18,
    projections: [
      { year: 1, revenue: 1_620_000, expenses: 1_360_000, ebitda:  260_000, cumulativeCashFlow: -1_590_000 },
      { year: 2, revenue: 2_430_000, expenses: 1_750_000, ebitda:  680_000, cumulativeCashFlow:  -910_000 },
      { year: 3, revenue: 3_050_000, expenses: 2_020_000, ebitda: 1_030_000, cumulativeCashFlow:   120_000 },
      { year: 4, revenue: 3_420_000, expenses: 2_180_000, ebitda: 1_240_000, cumulativeCashFlow: 1_360_000 },
      { year: 5, revenue: 3_780_000, expenses: 2_310_000, ebitda: 1_470_000, cumulativeCashFlow: 2_830_000 },
    ],
    revenueByPayor: [
      { payor: 'Commercial',  amount: 2_203_200 },
      { payor: 'Medicare',    amount: 777_600  },
      { payor: 'Medicaid',    amount: 162_000  },
      { payor: 'Self-Pay',    amount:  97_200  },
    ],
  },

  workforce: {
    availableRNs: 2_840,
    availableMDs: 618,
    averageRNWage: 81_400,
    averageMDCompensation: 488_000,
    unemploymentRate: 3.6,
    healthcareJobGrowth: 12.4,
    supplyDemandRatio: 0.89,
  },

  payor: {
    distribution: [
      { payor: 'Commercial / PPO', percentage: 68, reimbursementIndex: 9.2 },
      { payor: 'Medicare',         percentage: 24, reimbursementIndex: 6.1 },
      { payor: 'Medicaid',         percentage:  5, reimbursementIndex: 3.8 },
      { payor: 'Self-Pay',         percentage:  3, reimbursementIndex: 5.0 },
    ],
    blendedReimbursementRate: 7.8,
    commercialRate: 68,
    medicareRate: 24,
    medicaidRate: 5,
    selfPayRate: 3,
  },

  regulatory: {
    state: 'TX',
    licensingComplexity: 'Moderate',
    estimatedDaysToOpen: 120,
    certificateOfNeed: false,
    requirements: [
      { item: 'State Medical Facility License',   status: 'Required', timelineDays: 45 },
      { item: 'DEA Registration',                 status: 'Required', timelineDays: 30 },
      { item: 'Medicare/Medicaid Enrollment',     status: 'Required', timelineDays: 90 },
      { item: 'Malpractice / Liability Insurance',status: 'Required', timelineDays: 14 },
      { item: 'CLIA Waiver (in-house lab)',        status: 'Optional', timelineDays: 21 },
      { item: 'Certificate of Need (CON)',         status: 'N/A',      timelineDays: 0  },
    ],
  },

  risks: [
    { category: 'Market',      description: 'New competitor opens within 2 miles',         likelihood: 'Medium', impact: 'High',   mitigationStrategy: 'Lock in referral relationships early; build brand differentiation' },
    { category: 'Financial',   description: 'CMS reimbursement rate cuts (2–5%)',           likelihood: 'High',   impact: 'Medium', mitigationStrategy: 'Grow commercial payor mix; diversify revenue streams' },
    { category: 'Workforce',   description: 'Surgeon recruitment / retention difficulty',   likelihood: 'Medium', impact: 'High',   mitigationStrategy: 'Competitive comp + signing bonus; equity sharing model' },
    { category: 'Regulatory',  description: 'State licensing delays exceed 90 days',        likelihood: 'Low',    impact: 'Medium', mitigationStrategy: 'Submit applications 6 months before target open date' },
    { category: 'Operational', description: 'Ramp period longer than modeled (>18 months)', likelihood: 'Low',    impact: 'High',   mitigationStrategy: 'Phased hire plan; conservative Year 1 revenue assumptions' },
  ],

  growthProjections: [
    { year: 'Year 1', demandIndex: 100, marketShare: 5,  projectedVisits:  1_620, projectedRevenue: 1_620_000 },
    { year: 'Year 2', demandIndex: 108, marketShare: 10, projectedVisits:  3_024, projectedRevenue: 2_430_000 },
    { year: 'Year 3', demandIndex: 117, marketShare: 17, projectedVisits:  4_788, projectedRevenue: 3_050_000 },
    { year: 'Year 4', demandIndex: 125, marketShare: 22, projectedVisits:  5_940, projectedRevenue: 3_420_000 },
    { year: 'Year 5', demandIndex: 135, marketShare: 26, projectedVisits:  7_020, projectedRevenue: 3_780_000 },
  ],

  aiRecommendations: `## Site Assessment — AI Analysis (Demo Mode)

**Overall Verdict: STRONG BUY — Score 7.9/10**

This Austin, TX orthopedic surgery location presents a compelling investment opportunity driven by three primary factors:

### Key Strengths

**1. Favourable demographic runway** — The 10-mile trade area holds 89,420 target-age residents growing at 2.8% annually. With musculoskeletal disorder prevalence at 28.4%, demand fundamentals are robust and accelerating.

**2. Manageable competitive landscape** — Only 3 direct competitors, none within 3 miles of the proposed site. The nearest competitor (Austin Orthopedic Specialists, 3.2 miles) serves a different sub-market. Estimated 22% market share capture is achievable by Year 3.

**3. Exceptional referral network** — 47 referring physicians within 5 miles and two major hospital systems within 4 miles represent a built-in patient pipeline. Estimated 180 monthly referrals at ramp supports the Year 2 revenue model.

### Financial Outlook

The NPV of $1.42M at a 10% discount rate and IRR of 24.6% exceed typical healthcare real estate hurdle rates. The 3.8-year payback is favorable for this specialty segment.

### Recommended Next Steps

1. Initiate lease LOI negotiation — favorable tenant market in this submarket
2. Begin physician recruitment (target: 2 orthopedic surgeons + 1 PA) immediately
3. Submit TX medical facility license application within 30 days
4. Engage billing specialists experienced in commercial PPO contracting
5. Build referral relationship program with top-10 PCPs within 2 miles

*This analysis uses demo data. Connect real U.S. Census ACS, NPPES, and CMS APIs for live site scoring.*`,
}

export function getMockEvaluation(id = 'demo'): EvaluationResult {
  const scores = computeScores(MOCK_ANALYSIS_DATA)
  const composite = computeComposite(scores)

  return {
    id,
    siteName:   '123 Medical Pkwy — Orthopedic Center',
    address:    '123 Medical Pkwy',
    city:       'Austin',
    state:      'TX',
    specialty:  'Orthopedic Surgery',
    compositeScore: composite,
    scores,
    data:       MOCK_ANALYSIS_DATA,
    createdAt:  new Date().toISOString(),
    isMockData: true,
  }
}
