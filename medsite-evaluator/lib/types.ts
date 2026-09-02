// ============================================================
// MedSite Evaluator -- Shared TypeScript Types
// ============================================================

import type { MarketDemandDetail } from './market-demand/types'
export type { MarketDemandDetail }

export type SubscriptionTier = 'FREE' | 'ADVANCED' | 'PRO'

export interface AuthUser {
  id: string
  email: string
  name: string
  tier: SubscriptionTier
}

// Competition relationship types (exported for reuse)
export type CompetitionRelationship = 'DIRECT' | 'INDIRECT' | 'REFERRAL' | 'IRRELEVANT' | 'UNKNOWN'
export type ClassificationConfidence = 'HIGH' | 'MEDIUM' | 'LOW'

// -- Intake Form --

export interface EvaluationInput {
  siteName: string
  address: string
  city: string
  state: string
  zip: string
  specialty: string
  squareFeet: number
  leaseOrBuy: 'lease' | 'buy'
  tradeAreaMiles: number
  notes?: string
  // -- Revenue
  numDoctors: number
  patientsPerDoctorPerDay: number
  operatingDaysPerMonth: number
  avgConsultationFee: number
  procedureRevenueMonthly: number
  pharmacyRevenueMonthly: number
  noShowRatePct: number
  insurancePatientPct: number
  // -- Staff costs (monthly)
  doctorSalariesMonthly: number
  nursingStaffMonthly: number
  adminStaffMonthly: number
  // -- Operating expenses (monthly)
  monthlyRent: number
  utilitiesMonthly: number
  softwareMonthly: number
  marketingMonthly: number
  medicalSuppliesMonthly: number
  otherOperatingMonthly: number
  // -- One-time costs
  buildOutCost: number
  equipmentCost: number
  // -- Growth assumptions
  patientGrowthRatePct: number
  feeIncreaseRatePct: number
}

// -- Scoring --

export type ScoreCategory =
  | 'marketDemand'
  | 'competition'
  | 'referralNetwork'
  | 'financialViability'
  | 'siteAccess'
  | 'workforce'
  | 'regulatory'
  | 'payorMix'

export const SCORE_WEIGHTS: Record<ScoreCategory, number> = {
  marketDemand:       0.20,
  competition:        0.15,
  referralNetwork:    0.15,
  financialViability: 0.20,
  siteAccess:         0.10,
  workforce:          0.10,
  regulatory:         0.05,
  payorMix:           0.05,
}

export const SCORE_LABELS: Record<ScoreCategory, string> = {
  marketDemand:       'Market Demand',
  competition:        'Competition',
  referralNetwork:    'Referral Network',
  financialViability: 'Financial Viability',
  siteAccess:         'Site & Access',
  workforce:          'Workforce',
  regulatory:         'Regulatory',
  payorMix:           'Payor Mix',
}

export interface CategoryScore {
  category: ScoreCategory
  label: string
  score: number      // 0-10
  weight: number
  weighted: number   // score * weight
  signals: string[]  // brief bullet reasons
}

// -- Analysis Data --

export interface DemographicData {
  totalPopulation:       number
  adultPopulation?:      number   // 18+ residents — correct denominator for CDC PLACES rates
  targetPopulation:      number   // residents in specialty target age bands (recomputed per profile in scorer)
  medianAge:             number
  medianHouseholdIncome: number
  ageDistribution:       { group: string; count: number }[]
  diseasePrevalence:     {
    condition: string; rate: number; count: number; measureId?: string
    denominatorPopulation?: number  // actual adults 18+ used for count (CDC vs Census may differ)
  }[]
  annualizedGrowthPct?:  number | null
  censusAvailable?:      boolean  // false when ACS failed; FIPS/county may still be known
  countyName?:           string   // e.g. "Forsyth County" (from Census geocoder)
  stateFips?:            string
  countyFips?:           string
  fips5?:                string   // 5-digit combined FIPS (e.g. "13117")
  growthTrace?: {
    pop2019:      number | null
    pop2022:      number
    yearsElapsed: number
    formula:      string
  }
}

export interface Competitor {
  name: string
  distance: number  // miles
  specialty: string
  beds?: number
  rating?: number
  lat?: number
  lng?: number
  // New classification fields (optional for backward compat with old saved evaluations)
  relationship?: CompetitionRelationship
  confidence?: ClassificationConfidence
  confidenceScore?: number
  source?: string
  googlePlaceId?: string
  osmElementId?: string
  reasons?: string[]
}

export interface CompetitionData {
  competitors: Competitor[]
  selectedSubtype?: string
  directCount?: number
  indirectCount?: number
  referralCount?: number
  dataQuality?: string
  marketSaturationScore: number  // 0–10 (10 = highly saturated = bad; 0 = empty market = good)
  estimatedMarketShare: number
}

export interface ReferralData {
  physiciansWithin5Miles: number
  physiciansWithin10Miles: number
  nearbyHospitals: { name: string; distance: number; beds: number }[]
  specialtyBreakdown: { specialty: string; count: number }[]
  estimatedMonthlyReferrals: number
}

export interface FinancialProjection {
  year: number
  revenue: number
  expenses: number
  ebitda: number
  cumulativeCashFlow: number
}

export interface FinancialData {
  initialInvestment: number
  annualRevenue: number
  operatingMargin: number
  npv: number
  irr: number
  paybackYears: number
  breakEvenMonths: number
  projections: FinancialProjection[]
  revenueByPayor: { payor: string; amount: number }[]
}

export interface WorkforceData {
  availableRNs: number
  availableMDs: number
  averageRNWage: number
  averageMDCompensation: number
  unemploymentRate: number
  healthcareJobGrowth: number
  supplyDemandRatio: number
  hpsa?: {
    primaryCare: boolean
    mentalHealth: boolean
    score: number           // 0-25, higher = worse shortage
    shortage: 'none' | 'mild' | 'moderate' | 'severe'
  }
}

export interface PayorData {
  distribution: { payor: string; percentage: number; reimbursementIndex: number }[]
  blendedReimbursementRate: number
  commercialRate: number
  medicareRate: number
  medicaidRate: number
  selfPayRate: number
}

export interface RegulatoryData {
  state: string
  licensingComplexity: 'Low' | 'Moderate' | 'High'
  estimatedDaysToOpen: number
  requirements: { item: string; status: 'Required' | 'Optional' | 'N/A'; timelineDays: number }[]
  certificateOfNeed: boolean
}

export interface RiskFactor {
  category: string
  description: string
  likelihood: 'Low' | 'Medium' | 'High'
  impact: 'Low' | 'Medium' | 'High'
  mitigationStrategy: string
}

export interface GrowthProjection {
  year: string
  demandIndex: number
  marketShare: number
  projectedVisits: number
  projectedRevenue: number
}

export interface SiteAccessData {
  roadName: string
  roadType: string
  estimatedDailyTraffic: number
  trafficScore: number
  parkingLotsNearby: number
  transitStopsNearby: number
  nearbyAmenities: { name: string; type: string; distanceMi: number }[]
  intersectionType: string
  visibilityScore: number
}

export interface AnalysisData {
  demographics: DemographicData
  competition:  CompetitionData
  referrals:    ReferralData
  financial:    FinancialData
  workforce:    WorkforceData
  payor:        PayorData
  regulatory:   RegulatoryData
  risks:        RiskFactor[]
  growthProjections: GrowthProjection[]
  aiRecommendations?: string
  siteLat?: number
  siteLng?: number
  siteAccess?: SiteAccessData
  marketDemandDetail?: MarketDemandDetail
}

// -- Full Evaluation Result --

export interface EvaluationResult {
  id: string
  siteName: string
  address: string
  city: string
  state: string
  specialty: string
  compositeScore: number
  scores: CategoryScore[]
  data: AnalysisData
  createdAt: string
  isMockData: boolean
}

// -- Dashboard Tab Config --

export interface TabConfig {
  id: string
  label: string
  minTier: SubscriptionTier
}

export const DASHBOARD_TABS: TabConfig[] = [
  { id: 'executive',    label: 'Executive Summary',  minTier: 'FREE' },
  { id: 'market',       label: 'Market Demand',       minTier: 'FREE' },
  { id: 'competition',  label: 'Competition',         minTier: 'FREE' },
  { id: 'referrals',    label: 'Referral Network',    minTier: 'ADVANCED' },
  { id: 'financial',    label: 'Financial Modeling',  minTier: 'ADVANCED' },
  { id: 'site',         label: 'Site & Access',       minTier: 'ADVANCED' },
  { id: 'regulatory',   label: 'Regulatory',          minTier: 'ADVANCED' },
  { id: 'workforce',    label: 'Workforce',           minTier: 'ADVANCED' },
  { id: 'payor',        label: 'Payor Mix',           minTier: 'PRO' },
  { id: 'growth',       label: 'Growth Projections',  minTier: 'PRO' },
  { id: 'risk',         label: 'Risk Assessment',     minTier: 'PRO' },
  { id: 'ai',           label: 'AI Recommendations', minTier: 'PRO' },
]

export const TIER_RANK: Record<SubscriptionTier, number> = {
  FREE: 0, ADVANCED: 1, PRO: 2
}

export function canAccessTab(_userTier: SubscriptionTier, _minTier: SubscriptionTier): boolean {
  return true // all tiers unlocked during development
}
