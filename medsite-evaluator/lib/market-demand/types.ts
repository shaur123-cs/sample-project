export interface SpecialtyDemandProfile {
  key: string
  displayName: string
  // Age bands that are high-utilization for this specialty (from ACS chart groups)
  targetAgeBands: ('0–17' | '18–34' | '35–44' | '45–54' | '55–64' | '65–74' | '75+')[]
  targetAgeDescription: string
  // CDC PLACES measure IDs most relevant to this specialty (in priority order)
  primaryConditions: string[]  // shown first, counted in scoring
  secondaryConditions: string[] // shown if available, lower weight
  // Scoring dimension weights (must sum to 1.0; if growth unavailable, renormalize)
  scoringWeights: {
    population: number   // addressable population size
    ageFit: number       // share of population in target age bands
    conditionBurden: number // relevant condition prevalence
    growth: number       // population growth trend
  }
}

export interface DemandComponentScore {
  value: number
  benchmark: number | null
  benchmarkLabel: string | null
  score: number         // 0–10
  plannedWeight: number // raw profile weight (before renormalization for missing data)
  weight: number        // effective weight after renormalization (used in final score math)
  contribution: number  // score × weight (computed with exact weight, displayed rounded)
  source: string
  explanation: string
  available: boolean
}

export interface MarketDemandConfidence {
  score: number          // 0–1
  level: 'High' | 'Medium' | 'Low'
  geographicLevel: 'city' | 'county' | 'state' | 'national' | 'none'
  availableSources: string[]
  missingSources: string[]
  fallbackSources: string[]
  notes: string[]
}

export interface MarketDemandDetail {
  score: number         // 0–10 final weighted score
  components: {
    population: DemandComponentScore
    ageFit: DemandComponentScore
    conditionBurden: DemandComponentScore
    growth: DemandComponentScore
  }
  confidence: MarketDemandConfidence
  narrative: string
  positiveDrivers: string[]
  negativeDrivers: string[]
  targetPopulation: number
  targetPopulationPercent: number
  targetAgeBands: string[]
  targetPopulationExplanation: string
  primaryConditions: string[]   // measureIds of primary indicators (higher weight in condition score)
  secondaryConditions: string[] // measureIds of secondary indicators (lower weight in condition score)
  adultPopulation: number       // 18+ county residents (denominator for CDC PLACES rates)
  dataGeographicLevel: 'city' | 'county'
  dataYear: string
  geography: {
    analysisLevel: 'city' | 'county'
    countyName: string  // "Forsyth County" — county-level analysis geography
    state: string       // "GA"
    fips5?: string      // 5-digit county FIPS e.g. "13117"
    siteCity: string    // entered city name e.g. "Cumming" — site location, NOT analysis geography
  }
  cdcStatus: {          // single source of truth for CDC availability — used by all UI sections
    available:       boolean
    geographyLevel:  'city' | 'county' | 'none'
    locationId:      string      // FIPS or city name used in query
    dataset:         string      // e.g. "i46a-9kgh"
    recordsReturned: number
    measuresMatched: number
  }
}
