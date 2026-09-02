'use client'
import dynamic from 'next/dynamic'
import type { EvaluationResult } from '@/lib/types'

const SiteMap = dynamic(() => import('@/components/dashboard/SiteMap'), { ssr: false, loading: () => <div className="h-64 bg-[#16191f] rounded-lg animate-pulse" /> })

function scoreBar(s: number) {
  const color = s >= 8 ? '#10b981' : s >= 6 ? '#00b4d8' : '#f59e0b'
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-24 bg-[#2c3047] rounded-full overflow-hidden">
        <div className="h-full rounded-full" style={{ width: `${s * 10}%`, backgroundColor: color }} />
      </div>
      <span className="text-xs font-medium" style={{ color }}>{s}/10</span>
    </div>
  )
}

export default function SiteAccessTab({ data }: { data: EvaluationResult }) {
  const siteScore = data.scores.find(s => s.category === 'siteAccess')
  const sa = data.data.siteAccess
  const siteLat = data.data.siteLat
  const siteLng = data.data.siteLng

  const metrics = sa ? [
    { label: 'Road Type',          value: sa.roadType,                                        score: sa.trafficScore,    note: sa.roadName },
    { label: 'Est. Daily Traffic', value: `${sa.estimatedDailyTraffic.toLocaleString()} ADT`, score: sa.trafficScore,    note: 'Estimated from OSM road classification' },
    { label: 'Visibility Score',   value: `${sa.visibilityScore}/10`,                         score: sa.visibilityScore, note: sa.intersectionType },
    { label: 'Transit Stops',      value: `${sa.transitStopsNearby} stop${sa.transitStopsNearby !== 1 ? 's' : ''}`,    score: Math.min(10, sa.transitStopsNearby * 2.5), note: 'Bus stops within 0.5 mi (OSM)' },
    { label: 'Nearby Amenities',   value: `${sa.nearbyAmenities.length} found`,               score: Math.min(10, sa.nearbyAmenities.length * 1.2), note: 'Pharmacy, lab, imaging etc.' },
    { label: 'Parking Lots',       value: sa.parkingLotsNearby > 0 ? `${sa.parkingLotsNearby} found` : 'Verify on-site', score: sa.parkingLotsNearby > 0 ? Math.min(10, sa.parkingLotsNearby * 2.5) : 6, note: sa.parkingLotsNearby > 0 ? 'Via Foursquare Places' : 'Add FOURSQUARE_API_KEY for accurate parking data' },
  ] : []

  return (
    <div className="space-y-6">
      {/* Score header */}
      <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-6 flex items-center gap-6">
        <div>
          <div className="text-5xl font-bold text-[#00b4d8]">{siteScore?.score.toFixed(1)}</div>
          <div className="text-slate-400 text-sm mt-1">Site & Access Score</div>
        </div>
        <div className="flex-1 border-l border-[#2c3047] pl-6">
          <h3 className="text-slate-200 font-semibold mb-1">Site Characterization</h3>
          {sa ? (
            <p className="text-slate-400 text-sm leading-relaxed">
              Located on <strong className="text-slate-300">{sa.roadName}</strong> — a {sa.roadType.toLowerCase()} with an estimated{' '}
              <strong className="text-slate-300">{sa.estimatedDailyTraffic.toLocaleString()} vehicles/day</strong>.{' '}
              {sa.transitStopsNearby > 0
                ? `${sa.transitStopsNearby} transit stop${sa.transitStopsNearby !== 1 ? 's' : ''} within 0.5 miles.`
                : 'No transit stops within 0.5 miles.'}{' '}
              {sa.nearbyAmenities.length > 0
                ? `${sa.nearbyAmenities.length} nearby amenities including ${sa.nearbyAmenities.slice(0,2).map(a => a.name).join(' and ')}.`
                : ''}
            </p>
          ) : (
            <p className="text-slate-500 text-sm">Site access data unavailable — enter a street address to enable.</p>
          )}
        </div>
      </div>

      {/* Map */}
      {siteLat && siteLng && (
        <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-6">
          <h3 className="text-slate-200 font-semibold mb-4">Site Location</h3>
          <SiteMap siteLat={siteLat} siteLng={siteLng} amenities={sa?.nearbyAmenities ?? []} />
          <p className="text-slate-600 text-xs mt-2">© OpenStreetMap contributors</p>
        </div>
      )}

      {/* Metrics */}
      {sa && (
        <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-6">
          <h3 className="text-slate-200 font-semibold mb-5">Site Access Metrics</h3>
          <div className="divide-y divide-[#2c3047]">
            {metrics.map(m => (
              <div key={m.label} className="flex items-center justify-between py-4">
                <div>
                  <div className="text-slate-300 text-sm font-medium">{m.label}</div>
                  <div className="text-slate-500 text-xs mt-0.5">{m.note}</div>
                </div>
                <div className="flex items-center gap-6">
                  <div className="text-slate-200 font-semibold text-sm text-right w-32">{m.value}</div>
                  {scoreBar(m.score)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Nearby amenities list */}
      {sa && sa.nearbyAmenities.length > 0 && (
        <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-6">
          <h3 className="text-slate-200 font-semibold mb-4">Nearby Amenities <span className="text-slate-500 text-sm font-normal">(within 0.5 mi)</span></h3>
          <div className="grid grid-cols-2 gap-2">
            {sa.nearbyAmenities.map(a => (
              <div key={a.name} className="flex items-center justify-between bg-[#16191f] rounded-lg px-3 py-2.5">
                <div>
                  <div className="text-slate-300 text-sm font-medium">{a.name}</div>
                  <div className="text-slate-500 text-xs">{a.type}</div>
                </div>
                <div className="text-slate-400 text-xs">{a.distanceMi} mi</div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="bg-[#16191f] border border-[#2c3047] rounded-lg px-5 py-4">
        <p className="text-slate-500 text-sm">
          <strong className="text-slate-400">Data source:</strong> Road classification and amenities from OpenStreetMap via Overpass API.
          Traffic estimates are derived from road type — actual counts require StreetLight Data or AADT datasets.
        </p>
      </div>
    </div>
  )
}
