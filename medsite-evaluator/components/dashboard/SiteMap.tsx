'use client'
import { useEffect, useRef, useState } from 'react'

interface Amenity { name: string; type: string; distanceMi: number }

const RING_COLORS = ['#f59e0b', '#00b4d8', '#10b981'] // 15min, 10min, 5min
const RING_LABELS = ['15 min', '10 min', '5 min']

export default function SiteMap({ siteLat, siteLng, amenities }: { siteLat: number; siteLng: number; amenities: Amenity[] }) {
  const ref = useRef<HTMLDivElement>(null)
  const mapRef = useRef<import('leaflet').Map | null>(null)
  const [isoLoaded, setIsoLoaded] = useState(false)

  useEffect(() => {
    if (!ref.current || mapRef.current) return

    import('leaflet').then(async L => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      delete (L.Icon.Default.prototype as any)._getIconUrl
      L.Icon.Default.mergeOptions({
        iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
        iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
        shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
      })

      if (!ref.current || mapRef.current) return
      mapRef.current = L.map(ref.current).setView([siteLat, siteLng], 13)
      const map = mapRef.current
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(map)

      // Try to fetch drive-time isochrones
      try {
        const res = await fetch(`/api/isochrone?lat=${siteLat}&lng=${siteLng}`)
        if (res.ok) {
          const geojson = await res.json()
          const features = geojson?.features ?? []
          // ORS returns largest ring first — draw in reverse so smaller rings appear on top
          features.forEach((feature: GeoJSON.Feature, i: number) => {
            L.geoJSON(feature, {
              style: {
                color: RING_COLORS[i] ?? '#888',
                fillColor: RING_COLORS[i] ?? '#888',
                fillOpacity: 0.08,
                weight: 2,
                dashArray: i === 0 ? '6' : i === 1 ? '4' : undefined,
              },
            }).addTo(map!).bindPopup(`<b>Drive-time: ${RING_LABELS[i]}</b>`)
          })
          setIsoLoaded(true)
        }
      } catch { /* no isochrones — show plain map */ }

      // Fallback: simple 0.5mi radius circle if no isochrone
      if (!isoLoaded) {
        L.circle([siteLat, siteLng], {
          radius: 800, color: '#00b4d8', fillColor: '#00b4d8',
          fillOpacity: 0.05, weight: 1, dashArray: '4',
        }).addTo(map)
      }

      // Site marker
      const siteIcon = L.divIcon({
        html: '<div style="background:#00b4d8;width:16px;height:16px;border-radius:50%;border:3px solid white;box-shadow:0 0 8px #00b4d8"></div>',
        className: '', iconSize: [16, 16], iconAnchor: [8, 8],
      })
      L.marker([siteLat, siteLng], { icon: siteIcon }).addTo(map).bindPopup('<b>Proposed Site</b>').openPopup()
    })

    return () => { mapRef.current?.remove(); mapRef.current = null }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [siteLat, siteLng])

  return (
    <div className="space-y-3">
      <div ref={ref} style={{ height: '300px', width: '100%', borderRadius: '8px' }} />
      <div className="flex gap-4 text-xs text-slate-500">
        <span className="flex items-center gap-1.5"><span className="inline-block w-3 h-0.5 bg-emerald-400"></span> 5-min drive</span>
        <span className="flex items-center gap-1.5"><span className="inline-block w-3 h-0.5 bg-[#00b4d8]"></span> 10-min drive</span>
        <span className="flex items-center gap-1.5"><span className="inline-block w-3 h-0.5 bg-amber-400"></span> 15-min drive</span>
        {!isoLoaded && <span className="text-slate-600">· Add ORS_API_KEY to .env.local for drive-time rings</span>}
      </div>
    </div>
  )
}
