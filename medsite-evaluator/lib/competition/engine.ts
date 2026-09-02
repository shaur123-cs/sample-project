import type { ClassifiedCompetitor, CompetitionResult, RawPlace } from './types'
import { classifyPlace, DIRECT_THRESHOLD } from './classifier'
import { deduplicateCompetitors } from './deduplicator'
import { fetchOsmRawPlaces, haversineDistance } from '../apis/overpass'
import { fetchGoogleRawPlaces } from './googlePlaces'

function distanceWeight(mi: number): number {
  if (mi <= 1) return 1.0
  if (mi <= 3) return 0.8
  if (mi <= 5) return 0.5
  if (mi <= 8) return 0.3
  return 0.15
}

function computeSaturation(direct: ClassifiedCompetitor[], targetPop: number): { score: number; label: string } {
  if (direct.length === 0) return { score: 0, label: 'Very Low' }
  const weighted = direct.reduce((s, c) => s + distanceWeight(c.distanceMiles), 0)
  let score = Math.min(10, weighted * 1.5)
  if (targetPop > 0) {
    const per10k = (direct.length / targetPop) * 10_000
    score = Math.min(10, score * Math.sqrt(per10k / 3.5))
  }
  score = Math.round(Math.min(10, Math.max(0, score)) * 10) / 10
  const label = score >= 8 ? 'Very High' : score >= 6.5 ? 'High' : score >= 4.5 ? 'Moderate' : score >= 2.5 ? 'Low' : 'Very Low'
  return { score, label }
}

function computeMarketShare(direct: ClassifiedCompetitor[]): number {
  if (direct.length === 0) return 45
  const pressure = direct.reduce((s, c) => s + distanceWeight(c.distanceMiles), 0)
  const base = Math.min(40, 100 / (direct.length + 1))
  return Math.max(5, Math.min(45, Math.round(base - Math.min(15, pressure * 3) + 5)))
}

export async function getCompetitors(opts: {
  lat: number
  lng: number
  tradeAreaMiles: number
  subtype: string
  targetPopulation?: number
}): Promise<CompetitionResult> {
  const { lat, lng, tradeAreaMiles, subtype, targetPopulation = 0 } = opts
  const radiusMeters = Math.round(tradeAreaMiles * 1609.34)
  console.log(`[competition-engine] ${subtype} @ (${lat.toFixed(4)},${lng.toFixed(4)}) r=${tradeAreaMiles}mi`)

  const [osmPlaces, googlePlaces] = await Promise.all([
    fetchOsmRawPlaces(lat, lng, radiusMeters, subtype),
    fetchGoogleRawPlaces(lat, lng, radiusMeters, subtype),
  ])

  const allRaw: RawPlace[] = [...googlePlaces, ...osmPlaces]
  console.log(`[competition-engine] raw: ${googlePlaces.length} Google + ${osmPlaces.length} OSM`)

  const classified: ClassifiedCompetitor[] = allRaw
    .filter(p => p.name.length >= 2)
    .map(p => {
      const distanceMiles = Math.round(haversineDistance(lat, lng, p.lat, p.lng) * 10) / 10
      const cls = classifyPlace(p, subtype, distanceMiles)
      return {
        id: p.id,
        name: p.name,
        lat: p.lat,
        lng: p.lng,
        address: p.address,
        rating: p.rating,
        ratingCount: p.ratingCount,
        source: p.source,
        googlePlaceId: p.googlePlaceId,
        osmElementId: p.osmElementId,
        ...cls,
      }
    })
    .filter(c => c.distanceMiles <= tradeAreaMiles && c.distanceMiles > 0.05)

  const deduped = deduplicateCompetitors(classified).sort((a, b) => a.distanceMiles - b.distanceMiles)

  const direct = deduped.filter(c => c.relationship === 'DIRECT' && c.confidenceScore >= DIRECT_THRESHOLD)
  const indirect = deduped.filter(c => c.relationship === 'INDIRECT')
  const referral = deduped.filter(c => c.relationship === 'REFERRAL')

  console.log(
    `[competition-engine] DIRECT=${direct.length} INDIRECT=${indirect.length} REFERRAL=${referral.length}` +
    ` IRRELEVANT=${deduped.filter(c => c.relationship === 'IRRELEVANT').length}` +
    ` UNKNOWN=${deduped.filter(c => c.relationship === 'UNKNOWN').length}`
  )

  const { score: saturationScore, label: saturationLabel } = computeSaturation(direct, targetPopulation)
  const estimatedMarketShare = computeMarketShare(direct)
  const dataQuality: 'HIGH' | 'MEDIUM' | 'LOW' = googlePlaces.length > 0 ? 'HIGH' : osmPlaces.length > 0 ? 'MEDIUM' : 'LOW'

  return {
    selectedSubtype: subtype,
    competitors: deduped,
    directCount: direct.length,
    indirectCount: indirect.length,
    referralCount: referral.length,
    saturationScore,
    saturationLabel,
    estimatedMarketShare,
    dataQuality,
  }
}
