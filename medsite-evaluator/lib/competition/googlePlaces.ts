// Google Places API (New) provider -- conditional on GOOGLE_MAPS_API_KEY
import type { RawPlace } from './types'
import { getTaxonomy } from './taxonomy'

const NEARBY_URL = 'https://places.googleapis.com/v1/places:searchNearby'
const TEXT_URL = 'https://places.googleapis.com/v1/places:searchText'
const FIELD_MASK = [
  'places.id', 'places.displayName', 'places.location',
  'places.formattedAddress', 'places.primaryType', 'places.types',
  'places.rating', 'places.userRatingCount',
].join(',')

interface GooglePlace {
  id?: string
  displayName?: { text: string }
  location?: { latitude: number; longitude: number }
  formattedAddress?: string
  primaryType?: string
  types?: string[]
  rating?: number
  userRatingCount?: number
}

async function gPost(url: string, body: object, apiKey: string): Promise<GooglePlace[]> {
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': FIELD_MASK,
      },
      body: JSON.stringify(body),
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    })
    if (!res.ok) { console.log(`[GooglePlaces] ${res.status}`); return [] }
    const data = await res.json()
    return data.places ?? []
  } catch (e) { console.log('[GooglePlaces] Error:', e); return [] }
}

function toRawPlace(p: GooglePlace): RawPlace | null {
  if (!p.location || !p.displayName?.text) return null
  return {
    id: p.id ? `google:${p.id}` : `google:${p.displayName.text}`,
    name: p.displayName.text,
    lat: p.location.latitude,
    lng: p.location.longitude,
    address: p.formattedAddress,
    primaryType: p.primaryType,
    types: p.types,
    rating: p.rating,
    ratingCount: p.userRatingCount,
    source: 'google',
    googlePlaceId: p.id,
  }
}

export async function fetchGoogleRawPlaces(lat: number, lng: number, radiusMeters: number, subtype: string): Promise<RawPlace[]> {
  const apiKey = process.env.GOOGLE_MAPS_API_KEY
  if (!apiKey) return []

  const tax = getTaxonomy(subtype)
  const circle = { center: { latitude: lat, longitude: lng }, radius: Math.min(radiusMeters, 50000) }
  const searches: Promise<GooglePlace[]>[] = []

  for (const type of tax.googleDirectTypes) {
    searches.push(gPost(NEARBY_URL, { includedTypes: [type], maxResultCount: 20, locationRestriction: { circle } }, apiKey))
  }

  const textQueries = tax.directNamePhrases.filter(p => p.split(' ').length >= 2).slice(0, 3)
  for (const q of textQueries) {
    searches.push(gPost(TEXT_URL, { textQuery: q, maxResultCount: 20, locationBias: { circle } }, apiKey))
  }

  const results = (await Promise.all(searches)).flat()
  const places = results.map(toRawPlace).filter((p): p is RawPlace => p !== null)
  console.log(`[GooglePlaces] ${places.length} raw places for "${subtype}"`)
  return places
}
