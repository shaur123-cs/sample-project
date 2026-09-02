import { NextRequest, NextResponse } from 'next/server'

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl
  const lat = searchParams.get('lat')
  const lng = searchParams.get('lng')

  if (!lat || !lng) return NextResponse.json({ error: 'lat and lng required' }, { status: 400 })

  try {
    // Public Valhalla instance by OpenStreetMap — completely free, no key required
    const query = JSON.stringify({
      locations: [{ lon: parseFloat(lng), lat: parseFloat(lat) }],
      costing: 'auto',
      contours: [{ time: 15, color: 'f59e0b' }, { time: 10, color: '00b4d8' }, { time: 5, color: '10b981' }],
      polygons: true,
    })

    const res = await fetch(`https://valhalla.openstreetmap.de/isochrone?json=${encodeURIComponent(query)}`, {
      headers: { 'Accept': 'application/json', 'User-Agent': 'MedSiteEvaluator/1.0' },
      next: { revalidate: 86400 },
    })

    if (!res.ok) {
      console.error('[Isochrone] Valhalla error:', res.status)
      return NextResponse.json({ error: 'Isochrone service unavailable' }, { status: 502 })
    }

    const geojson = await res.json()
    return NextResponse.json(geojson)
  } catch (e) {
    console.error('[Isochrone] error:', e)
    return NextResponse.json({ error: 'Failed to fetch isochrone' }, { status: 500 })
  }
}
