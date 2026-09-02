// Foursquare Places API v3 — free tier: 1,000 req/day, no credit card
// Docs: https://docs.foursquare.com/developer/reference/place-search

export interface FSQPlace {
  name: string
  category: string
  distanceM: number
  distanceMi: number
}

// Foursquare category IDs
const PARKING_CATS   = '19046,19047'            // Parking Lot, Parking Garage
const AMENITY_CATS   = '17069,15014,15039,15000,15041,15058,11112' // Pharmacy, Hospital, Doctor, Health, Lab, Clinic, Drug Store

async function fsqSearch(lat: number, lng: number, categories: string, radius: number, limit = 50): Promise<FSQPlace[]> {
  const key = process.env.FOURSQUARE_API_KEY
  if (!key) return []

  const url = `https://api.foursquare.com/v3/places/search?ll=${lat},${lng}&radius=${radius}&categories=${categories}&limit=${limit}&fields=name,categories,distance`
  try {
    const res = await fetch(url, {
      headers: { Authorization: key, Accept: 'application/json' },
      cache: 'no-store',
    })
    if (!res.ok) {
      console.log('[Foursquare] error:', res.status, await res.text())
      return []
    }
    const data = await res.json()
    return (data.results ?? []).map((p: { name: string; categories?: { name: string }[]; distance: number }) => ({
      name: p.name,
      category: p.categories?.[0]?.name ?? 'Place',
      distanceM: p.distance,
      distanceMi: Math.round((p.distance / 1609.34) * 100) / 100,
    }))
  } catch (e) {
    console.log('[Foursquare] fetch error:', e)
    return []
  }
}

export async function fetchParkingPlaces(lat: number, lng: number): Promise<FSQPlace[]> {
  return fsqSearch(lat, lng, PARKING_CATS, 800)
}

export async function fetchNearbyPlaces(lat: number, lng: number): Promise<FSQPlace[]> {
  return fsqSearch(lat, lng, AMENITY_CATS, 800)
}
