'use client'
import { useEffect, useRef } from 'react'
import type { Competitor } from '@/lib/types'

export default function CompetitorMap({ siteLat, siteLng, competitors }: {
  siteLat: number
  siteLng: number
  competitors: Competitor[]
}) {
  const ref = useRef<HTMLDivElement>(null)
  const mapRef = useRef<import('leaflet').Map | null>(null)

  useEffect(() => {
    if (!ref.current || mapRef.current) return

    import('leaflet').then(L => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      delete (L.Icon.Default.prototype as any)._getIconUrl
      L.Icon.Default.mergeOptions({
        iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
        iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
        shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
      })

      if (!ref.current || mapRef.current) return
      mapRef.current = L.map(ref.current).setView([siteLat, siteLng], 12)
      const map = mapRef.current

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
        maxZoom: 18,
      }).addTo(map)

      const siteIcon = L.divIcon({
        html: '<div style="background:#00b4d8;width:14px;height:14px;border-radius:50%;border:2px solid white;box-shadow:0 0 6px #00b4d8"></div>',
        className: '',
        iconSize: [14, 14],
        iconAnchor: [7, 7],
      })
      L.marker([siteLat, siteLng], { icon: siteIcon }).addTo(map).bindPopup('<b>Proposed Site</b>')

      competitors.forEach(c => {
        if (!c.lat || !c.lng) return
        let color: string
        const rel = c.relationship
        if (rel === 'REFERRAL') {
          color = '#3b82f6'        // blue
        } else if (rel === 'INDIRECT') {
          color = '#f59e0b'        // amber
        } else {
          // DIRECT (or old data without relationship) -- color by distance
          color = c.distance < 3 ? '#ef4444' : c.distance < 6 ? '#f59e0b' : '#10b981'
        }
        const icon = L.divIcon({
          html: "<div style=\"background:" + color + ";width:10px;height:10px;border-radius:50%;border:2px solid white;opacity:0.9\"></div>",
          className: '',
          iconSize: [10, 10],
          iconAnchor: [5, 5],
        })
        const relLabel = rel ? ' \u00b7 ' + rel.charAt(0) + rel.slice(1).toLowerCase() : ''
        L.marker([c.lat, c.lng], { icon }).addTo(map!).bindPopup("<b>" + c.name + "</b><br>" + c.specialty + relLabel + "<br>" + c.distance + " mi away")
      })
    })

    return () => { mapRef.current?.remove(); mapRef.current = null }
  }, [siteLat, siteLng, competitors])

  return <div ref={ref} style={{ height: '320px', width: '100%', borderRadius: '8px' }} />
}
