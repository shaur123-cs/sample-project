// OSM data provider -- returns RawPlace[] for classification by competition engine
import type { RawPlace } from '../competition/types'
import { getTaxonomy } from '../competition/taxonomy'

type OsmElement = {
  lat?: number; lon?: number
  center?: { lat: number; lon: number }
  tags?: Record<string, string>
  type?: string
  id?: number
}

export function haversineDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 3958.8
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLng = (lng2 - lng1) * Math.PI / 180
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

function buildSpecialtyQuery(lat: number, lng: number, radiusMeters: number, subtype: string): string {
  const tax = getTaxonomy(subtype)
  const around = `(around:${radiusMeters},${lat},${lng})`
  const lines: string[] = []
  const EL = ['node', 'way']

  for (const tagExpr of tax.osmDirectTags) {
    const [k, v] = tagExpr.split('=')
    for (const el of EL) lines.push(`${el}["${k}"="${v}"]${around};`)
  }

  if (tax.osmSpecialityValues.length > 0) {
    const regex = tax.osmSpecialityValues.join('|')
    for (const el of EL) lines.push(`${el}["healthcare:speciality"~"${regex}",i]${around};`)
  }

  const primaryPhrases = tax.directNamePhrases.filter(p => p.split(' ').length >= 2).slice(0, 5)
  if (primaryPhrases.length > 0) {
    const nameRegex = primaryPhrases.map(p => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')
    const genericTags = ['amenity=clinic', 'amenity=hospital', 'amenity=doctors', 'healthcare=clinic', 'healthcare=doctor', 'healthcare=centre']
    for (const tag of genericTags) {
      const [k, v] = tag.split('=')
      for (const el of EL) lines.push(`${el}["${k}"="${v}"]["name"~"${nameRegex}",i]${around};`)
    }
  }

  if (lines.length === 0) {
    for (const el of EL) {
      lines.push(`${el}["amenity"~"clinic|hospital|doctors"]${around};`)
      lines.push(`${el}["healthcare"~"clinic|hospital|doctor"]${around};`)
    }
  }

  return `[out:json][timeout:30];\n(\n  ${lines.join('\n  ')}\n);\nout center;`
}

function buildBroadHealthcareQuery(lat: number, lng: number, radiusMeters: number): string {
  const around = `(around:${radiusMeters},${lat},${lng})`
  const lines = ['node', 'way'].flatMap(el => [
    `${el}["healthcare"~"clinic|hospital|doctor|physiotherapist|rehabilitation|specialist|centre|dentist|dermatologist|psychiatrist|psychotherapist|optometrist|ophthalmologist|urgent_care"]${around};`,
    `${el}["amenity"~"clinic|hospital|doctors"]${around};`,
  ])
  return `[out:json][timeout:30];\n(\n  ${lines.join('\n  ')}\n);\nout center;`
}

async function runOverpassQuery(query: string): Promise<OsmElement[]> {
  try {
    const res = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'MedSiteEvaluator/1.0' },
      body: `data=${encodeURIComponent(query)}`,
      cache: 'no-store',
      signal: AbortSignal.timeout(35000),
    })
    if (!res.ok) { console.log(`[Overpass] HTTP ${res.status}`); return [] }
    const json = await res.json()
    return json.elements ?? []
  } catch (e) { console.log('[Overpass] Error:', e); return [] }
}

function osmToRawPlaces(elements: OsmElement[], siteLat: number, siteLng: number): RawPlace[] {
  const seen = new Set<string>()
  const results: RawPlace[] = []
  for (const e of elements) {
    const name = e.tags?.name
    if (!name || name.length < 2) continue
    const elat = e.lat ?? e.center?.lat ?? siteLat
    const elng = e.lon ?? e.center?.lon ?? siteLng
    if (haversineDistance(siteLat, siteLng, elat, elng) <= 0.05) continue
    const key = `${name.toLowerCase().trim()}:${elat.toFixed(4)}:${elng.toFixed(4)}`
    if (seen.has(key)) continue
    seen.add(key)
    const osmElementId = `osm:${e.type ?? 'node'}:${e.id ?? 0}`
    results.push({ id: osmElementId, name, lat: elat, lng: elng, osmTags: e.tags ?? {}, source: 'osm', osmElementId })
  }
  return results
}

export async function fetchOsmRawPlaces(lat: number, lng: number, radiusMeters: number, subtype: string): Promise<RawPlace[]> {
  console.log(`[Overpass] Fetching for "${subtype}" radius=${radiusMeters}m`)
  const [specElements, broadElements] = await Promise.all([
    runOverpassQuery(buildSpecialtyQuery(lat, lng, radiusMeters, subtype)),
    runOverpassQuery(buildBroadHealthcareQuery(lat, lng, radiusMeters)),
  ])
  console.log(`[Overpass] specialty=${specElements.length} broad=${broadElements.length}`)
  const places = osmToRawPlaces([...specElements, ...broadElements], lat, lng)
  console.log(`[Overpass] ${places.length} unique raw places`)
  return places.slice(0, 60)
}
