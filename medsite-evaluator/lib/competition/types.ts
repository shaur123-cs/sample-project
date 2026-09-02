export type CompetitionRelationship = 'DIRECT' | 'INDIRECT' | 'REFERRAL' | 'IRRELEVANT' | 'UNKNOWN'
export type ClassificationConfidence = 'HIGH' | 'MEDIUM' | 'LOW'
export type DataQuality = 'HIGH' | 'MEDIUM' | 'LOW'
export type CompetitorSource = 'google' | 'osm' | 'merged'

// Raw place from any data source before classification
export interface RawPlace {
  id: string           // google place id OR "osm:node:12345" etc
  name: string
  lat: number
  lng: number
  primaryType?: string  // google Places API (New) primaryType
  types?: string[]      // google Places API (New) types array
  osmTags?: Record<string, string>  // raw OSM tags
  address?: string
  website?: string
  rating?: number
  ratingCount?: number
  source: CompetitorSource
  googlePlaceId?: string
  osmElementId?: string
}

// Classified competitor result
export interface ClassifiedCompetitor {
  id: string
  name: string
  lat: number
  lng: number
  distanceMiles: number
  address?: string
  relationship: CompetitionRelationship
  detectedSpecialty: string   // human-readable label
  confidence: ClassificationConfidence
  confidenceScore: number     // 0.0-1.0
  reasons: string[]           // debug evidence
  rating?: number
  ratingCount?: number
  source: CompetitorSource
  googlePlaceId?: string
  osmElementId?: string
}

// Aggregated competition result
export interface CompetitionResult {
  selectedSubtype: string
  competitors: ClassifiedCompetitor[]
  directCount: number
  indirectCount: number
  referralCount: number
  // saturationScore: 0=empty market, 10=extremely saturated (NOT inverted -- high=bad)
  saturationScore: number
  saturationLabel: string
  estimatedMarketShare: number
  dataQuality: DataQuality
}
