export interface GeoPoint { lat: number; lng: number }

export async function geocodeAddress(address: string, city: string, state: string): Promise<GeoPoint | null> {
  const q = encodeURIComponent(`${address}, ${city}, ${state}, USA`)
  const url = `https://nominatim.openstreetmap.org/search?q=${q}&format=json&limit=1`
  try {
    const res = await fetch(url, { headers: { 'Accept': '*/*', 'User-Agent': 'MedSiteEvaluator/1.0' }, cache: 'no-store' })
    const data = await res.json()
    if (!data[0]) return null
    return { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) }
  } catch { return null }
}
