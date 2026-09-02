'use client'
import dynamic from 'next/dynamic'
import type { EvaluationResult, Competitor } from '@/lib/types'

const CompetitorMap = dynamic(() => import('@/components/dashboard/CompetitorMap'), { ssr: false, loading: () => <div className="h-80 bg-[#16191f] rounded-lg animate-pulse" /> })

const RELATIONSHIP_BADGE: Record<string, { label: string; classes: string }> = {
  DIRECT:   { label: 'Direct',     classes: 'bg-red-900/20 text-red-400 border-red-500/30' },
  INDIRECT: { label: 'Indirect',   classes: 'bg-amber-900/20 text-amber-400 border-amber-500/30' },
  REFERRAL: { label: 'Referral',   classes: 'bg-blue-900/20 text-blue-400 border-blue-500/30' },
  UNKNOWN:  { label: 'Unverified', classes: 'bg-[#2c3047] text-slate-500 border-[#2c3047]' },
}

function distanceBadge(d: number) {
  const color = d < 3 ? '#ef4444' : d < 6 ? '#f59e0b' : '#10b981'
  return <span className="text-xs font-medium" style={{ color }}>{d} mi</span>
}

function ratingBar(r?: number) {
  if (!r) return null
  return (
    <div className="flex items-center gap-1.5">
      <div className="flex gap-0.5">
        {[1,2,3,4,5].map(i => (
          <div key={i} className="w-2 h-2 rounded-sm" style={{ background: i <= Math.round(r) ? '#f59e0b' : '#2c3047' }} />
        ))}
      </div>
      <span className="text-slate-400 text-xs">{r.toFixed(1)}</span>
    </div>
  )
}

export default function CompetitionTab({ data }: { data: EvaluationResult }) {
  const c = data.data.competition
  const siteLat = data.data.siteLat
  const siteLng = data.data.siteLng
  const specialty = data.specialty

  const directCount = c.directCount ?? c.competitors.filter(x => !x.relationship || x.relationship === 'DIRECT').length
  const referralCount = c.referralCount ?? 0

  // saturationScore: 0=empty market, 10=extremely saturated (high=bad)
  const satScore = c.marketSaturationScore ?? 5
  const satLabel = satScore >= 8 ? 'Very High' : satScore >= 6.5 ? 'High' : satScore >= 4.5 ? 'Moderate' : satScore >= 2.5 ? 'Low' : 'Very Low'
  const satColor = satScore >= 6.5 ? '#ef4444' : satScore >= 4.5 ? '#f59e0b' : '#10b981'

  // Show DIRECT first, then INDIRECT, then REFERRAL — skip IRRELEVANT and UNKNOWN
  const tableCompetitors = c.competitors
    .filter(x => x.relationship === 'DIRECT' || x.relationship === 'INDIRECT' || x.relationship === 'REFERRAL' || !x.relationship)
    .sort((a, b) => {
      const order: Record<string, number> = { DIRECT: 0, INDIRECT: 1, REFERRAL: 2, UNKNOWN: 3 }
      const ao = order[a.relationship ?? 'UNKNOWN'] ?? 3
      const bo = order[b.relationship ?? 'UNKNOWN'] ?? 3
      if (ao !== bo) return ao - bo
      return a.distance - b.distance
    })

  const closestDirect = c.competitors
    .filter(x => x.relationship === 'DIRECT' || !x.relationship)
    .sort((a, b) => a.distance - b.distance)[0]

  // Map: show non-IRRELEVANT competitors
  const mapCompetitors = c.competitors.filter(x => x.relationship !== 'IRRELEVANT')

  const dataQuality = c.dataQuality ?? 'MEDIUM'

  return (
    <div className="space-y-6">
      {/* Data source badge */}
      <div className="flex items-center gap-2 text-xs text-slate-500 flex-wrap">
        <span className="bg-blue-500/10 border border-blue-500/20 text-blue-400 px-2 py-0.5 rounded-full font-medium">OpenStreetMap</span>
        <span>
          Showing <span className="text-slate-300 font-medium">{specialty}</span> competitors only
          {' '}&middot; classified by specialty type
        </span>
        <span className={"px-2 py-0.5 rounded-full border text-xs " + (dataQuality === 'HIGH' ? 'bg-emerald-900/20 text-emerald-400 border-emerald-500/30' : dataQuality === 'MEDIUM' ? 'bg-amber-900/20 text-amber-400 border-amber-500/30' : 'bg-[#2c3047] text-slate-500 border-[#2c3047]')}>
          Data: {dataQuality}
        </span>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-5">
          <div className="text-3xl font-bold text-slate-200">{directCount}</div>
          <div className="text-slate-300 text-sm font-medium mt-1">Direct Competitors</div>
          <div className="text-slate-500 text-xs mt-0.5">Verified {specialty} providers</div>
        </div>
        <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-5">
          <div className="text-2xl font-bold" style={{ color: satColor }}>{satLabel}</div>
          <div className="text-slate-300 text-sm font-medium mt-1">Market Saturation</div>
          <div className="text-slate-500 text-xs mt-0.5">Index: {satScore.toFixed(1)}/10</div>
        </div>
        <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-5">
          <div className="text-3xl font-bold text-[#00b4d8]">{c.estimatedMarketShare}%</div>
          <div className="text-slate-300 text-sm font-medium mt-1">Market Share Potential</div>
          <div className="text-slate-500 text-xs mt-0.5">Estimated at full ramp (Yr 3)</div>
        </div>
        <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-5">
          <div className="text-3xl font-bold text-blue-400">{referralCount}</div>
          <div className="text-slate-300 text-sm font-medium mt-1">Referral Opportunities</div>
          <div className="text-slate-500 text-xs mt-0.5">Nearby referring providers</div>
        </div>
      </div>

      {/* Map */}
      <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-slate-200 font-semibold">Competitive Map</h3>
          <span className="text-xs text-slate-500">OpenStreetMap · specialty-filtered</span>
        </div>
        {siteLat && siteLng ? (
          <>
            <CompetitorMap siteLat={siteLat} siteLng={siteLng} competitors={mapCompetitors} />
            <div className="mt-3 flex gap-4 text-xs text-slate-500 flex-wrap">
              <span className="flex items-center gap-1.5"><span className="inline-block w-2.5 h-2.5 rounded-full bg-[#00b4d8]" /> Proposed Site</span>
              <span className="flex items-center gap-1.5"><span className="inline-block w-2.5 h-2.5 rounded-full bg-red-400" /> Direct (&lt;3 mi)</span>
              <span className="flex items-center gap-1.5"><span className="inline-block w-2.5 h-2.5 rounded-full bg-amber-400" /> Direct (3-6 mi) / Indirect</span>
              <span className="flex items-center gap-1.5"><span className="inline-block w-2.5 h-2.5 rounded-full bg-blue-400" /> Referral</span>
              <span className="flex items-center gap-1.5"><span className="inline-block w-2.5 h-2.5 rounded-full bg-emerald-400" /> Direct (6+ mi)</span>
            </div>
          </>
        ) : (
          <div className="bg-[#16191f] rounded-lg h-40 flex items-center justify-center border border-dashed border-[#2c3047]">
            <p className="text-slate-500 text-sm">Enter a street address to enable the map</p>
          </div>
        )}
      </div>

      {/* Provider table */}
      <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-6">
        <h3 className="text-slate-200 font-semibold mb-5">Provider Analysis</h3>
        {tableCompetitors.length === 0 ? (
          <p className="text-slate-500 text-sm">No <span className="text-slate-300">{specialty}</span> providers found in trade area. This may indicate low competition — a positive signal.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-slate-500 text-xs uppercase tracking-wider border-b border-[#2c3047]">
                  <th className="pb-3 pr-4">Provider</th>
                  <th className="pb-3 pr-4">Relationship</th>
                  <th className="pb-3 pr-4">Type</th>
                  <th className="pb-3 pr-4">Distance</th>
                  <th className="pb-3">Rating</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2c3047]">
                {tableCompetitors.map((comp: Competitor) => {
                  const rel = comp.relationship ?? 'DIRECT'
                  const badge = RELATIONSHIP_BADGE[rel] ?? RELATIONSHIP_BADGE.UNKNOWN
                  return (
                    <tr key={comp.name + comp.distance}>
                      <td className="py-3 pr-4 text-slate-300 font-medium">{comp.name}</td>
                      <td className="py-3 pr-4">
                        <span className={"text-xs font-medium px-2 py-0.5 rounded-full border " + badge.classes}>{badge.label}</span>
                      </td>
                      <td className="py-3 pr-4 text-slate-400">{comp.specialty}</td>
                      <td className="py-3 pr-4">{distanceBadge(comp.distance)}</td>
                      <td className="py-3">{ratingBar(comp.rating)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="mt-6 pt-5 border-t border-[#2c3047]">
          <div className="flex gap-4 text-xs text-slate-400 flex-wrap">
            <span><span className="text-red-400 font-bold">Direct</span> — same specialty, counts toward saturation</span>
            <span><span className="text-amber-400 font-bold">Indirect</span> — related specialty, partial overlap</span>
            <span><span className="text-blue-400 font-bold">Referral</span> — potential referral source, not a competitor</span>
          </div>
        </div>
      </div>

      {/* Assessment */}
      <div className="bg-emerald-900/10 border border-emerald-500/20 rounded-xl p-5">
        <h4 className="text-emerald-400 font-semibold text-sm mb-2">{specialty} Competitive Assessment</h4>
        <p className="text-slate-400 text-sm leading-relaxed">
          {directCount === 0
            ? "No verified " + specialty + " competitors found in the trade area \u2014 this indicates a strong market opportunity. " + (referralCount > 0 ? referralCount + " nearby referral provider" + (referralCount !== 1 ? "s" : "") + " could drive patient flow." : "")
            : directCount + " verified " + specialty + " competitor" + (directCount !== 1 ? "s" : "") + " operate within the trade area." + (closestDirect ? " The nearest is " + closestDirect.distance + " miles away." : "") + " Market saturation is " + satLabel.toLowerCase() + " (" + satScore.toFixed(1) + "/10). Estimated Year 3 market share capture: " + c.estimatedMarketShare + "%." + (referralCount > 0 ? " " + referralCount + " nearby referral provider" + (referralCount !== 1 ? "s" : "") + " may drive patient flow." : "")
          }
        </p>
      </div>
    </div>
  )
}
