// Site & Access data via Foursquare (when key present) + OpenStreetMap Overpass API fallback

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

// OSM highway tag → estimated average daily traffic + label
const ROAD_TRAFFIC: Record<string, { adt: number; label: string; score: number }> = {
  motorway:       { adt: 65000, label: 'Highway / Interstate',   score: 9 },
  trunk:          { adt: 42000, label: 'Major Arterial',         score: 9 },
  primary:        { adt: 28000, label: 'Primary Arterial',       score: 8 },
  secondary:      { adt: 14000, label: 'Secondary Arterial',     score: 7 },
  tertiary:       { adt: 6000,  label: 'Collector Road',         score: 6 },
  unclassified:   { adt: 3000,  label: 'Local Road',             score: 4 },
  residential:    { adt: 1200,  label: 'Residential Street',     score: 3 },
  service:        { adt: 800,   label: 'Service/Access Road',    score: 2 },
}

const AMENITY_LABELS: Record<string, string> = {
  pharmacy: 'Pharmacy', hospital: 'Hospital', clinic: 'Clinic',
  doctors: 'Physician Office', laboratory: 'Lab', dentist: 'Dental',
  optician: 'Optician', physiotherapist: 'Physical Therapy',
  supermarket: 'Grocery', restaurant: 'Restaurant', bank: 'Bank',
}

function dist(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 3958.8
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLng = (lng2 - lng1) * Math.PI / 180
  const a = Math.sin(dLat/2)**2 + Math.cos(lat1*Math.PI/180)*Math.cos(lat2*Math.PI/180)*Math.sin(dLng/2)**2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a))
}

async function overpass(query: string) {
  const res = await fetch(`https://overpass-api.de/api/interpreter?data=${encodeURIComponent(query)}`, {
    headers: { 'Accept': '*/*', 'User-Agent': 'MedSiteEvaluator/1.0' },
    cache: 'no-store',
  })
  if (!res.ok) return null
  return res.json()
}

export async function fetchSiteAccessData(lat: number, lng: number): Promise<SiteAccessData | null> {
  // Step 1: road name from Nominatim (fast, reliable)
  let roadName = 'Unknown Road'
  let roadTag = 'secondary'
  try {
    const reverseRes = await fetch(
      `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&zoom=17`,
      { headers: { 'Accept': '*/*', 'User-Agent': 'MedSiteEvaluator/1.0' }, cache: 'no-store' }
    )
    if (reverseRes.ok) {
      const d = await reverseRes.json()
      roadName = d?.address?.road ?? d?.address?.street ?? d?.address?.hamlet ?? 'Unknown Road'
    }
  } catch { /* keep default */ }

  // Step 2: road type from Overpass (best-effort)
  try {
    const roadJson = await overpass(`[out:json][timeout:10];way["highway"](around:150,${lat},${lng});out tags;`)
    const ways = (roadJson?.elements ?? []).filter((e: { tags?: Record<string,string> }) => e.tags?.highway)
    const order = ['motorway','trunk','primary','secondary','tertiary','unclassified','residential','service']
    ways.sort((a: { tags?: Record<string,string> }, b: { tags?: Record<string,string> }) =>
      order.indexOf(a.tags?.highway ?? '') - order.indexOf(b.tags?.highway ?? ''))
    roadTag = ways[0]?.tags?.highway ?? 'secondary'
  } catch { /* keep default */ }

  const traffic = ROAD_TRAFFIC[roadTag] ?? ROAD_TRAFFIC.secondary

    // Step 3: parking + amenities — use Foursquare if key available, else OSM
  let elements: { type: string; tags?: Record<string, string>; lat?: number; lon?: number; center?: { lat: number; lon: number } }[] = []
  let fsqParking: import('./foursquare').FSQPlace[] = []
  let fsqAmenities: import('./foursquare').FSQPlace[] = []

  const hasFSQ = !!process.env.FOURSQUARE_API_KEY
  if (hasFSQ) {
    const { fetchParkingPlaces, fetchNearbyPlaces } = await import('./foursquare')
    ;[fsqParking, fsqAmenities] = await Promise.all([
      fetchParkingPlaces(lat, lng),
      fetchNearbyPlaces(lat, lng),
    ])
  } else {
    try {
      const query = `[out:json][timeout:25];(node["amenity"="parking"](around:800,${lat},${lng});way["amenity"="parking"](around:800,${lat},${lng});node["highway"="bus_stop"](around:800,${lat},${lng});node["amenity"~"pharmacy|hospital|clinic|doctors|laboratory|dentist|optician|physiotherapist|supermarket|bank"](around:800,${lat},${lng}););out center tags;`
      const json = await overpass(query)
      elements = json?.elements ?? []
    } catch { /* keep empty */ }
  }

  // Resolve parking, transit, amenities from whichever source we have
  let parkingCount = 0
  let transitCount = 0
  let amenities: { name: string; type: string; distanceMi: number }[] = []

  if (hasFSQ) {
    parkingCount = fsqParking.length
    amenities = fsqAmenities.map(p => ({ name: p.name, type: p.category, distanceMi: p.distanceMi }))
      .sort((a, b) => a.distanceMi - b.distanceMi).slice(0, 10)
    // Transit still from OSM (Foursquare doesn't have bus stops)
    try {
      const tJson = await overpass(`[out:json][timeout:10];node["highway"="bus_stop"](around:800,${lat},${lng});out;`)
      transitCount = tJson?.elements?.length ?? 0
    } catch { transitCount = 0 }
  } else {
    parkingCount = elements.filter(e => e.tags?.amenity === 'parking').length
    transitCount = elements.filter(e => e.tags?.amenity === 'bus_station' || e.tags?.highway === 'bus_stop').length
    amenities = elements
      .filter(e => e.tags?.amenity && AMENITY_LABELS[e.tags.amenity] && e.tags?.name)
      .map(e => {
        const elat = e.lat ?? e.center?.lat ?? lat
        const elng = e.lon ?? e.center?.lon ?? lng
        return { name: e.tags!.name!, type: AMENITY_LABELS[e.tags!.amenity!], distanceMi: Math.round(dist(lat, lng, elat, elng) * 100) / 100 }
      })
      .sort((a, b) => a.distanceMi - b.distanceMi).slice(0, 10)
  }

  return {
    roadName,
    roadType: traffic.label,
    estimatedDailyTraffic: traffic.adt,
    trafficScore: traffic.score,
    parkingLotsNearby: parkingCount,
    transitStopsNearby: transitCount,
    nearbyAmenities: amenities,
    intersectionType: 'Mid-block',
    visibilityScore: Math.min(10, traffic.score),
  }
}
