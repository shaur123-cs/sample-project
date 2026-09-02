'use client'
import { RadarChart, Radar, PolarGrid, PolarAngleAxis, ResponsiveContainer, Tooltip } from 'recharts'
import type { EvaluationResult } from '@/lib/types'

function scoreColor(s: number) {
  if (s >= 8) return '#10b981'
  if (s >= 6) return '#00b4d8'
  if (s >= 4) return '#f59e0b'
  return '#ef4444'
}

function Gauge({ score }: { score: number }) {
  const pct = score / 10
  const r = 80, cx = 100, cy = 100
  const arcLen = Math.PI * r
  const dash = pct * arcLen
  return (
    <svg viewBox="0 0 200 120" className="w-48 h-28">
      <path d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
        fill="none" stroke="#2c3047" strokeWidth="14" strokeLinecap="round" />
      <path d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
        fill="none" stroke={scoreColor(score)} strokeWidth="14" strokeLinecap="round"
        strokeDasharray={`${dash} ${arcLen}`} />
      <text x={cx} y={cy - 8} textAnchor="middle" className="text-3xl font-bold" fill={scoreColor(score)} fontSize="30" fontWeight="bold">
        {score.toFixed(1)}
      </text>
      <text x={cx} y={cy + 14} textAnchor="middle" fill="#8892a4" fontSize="11">out of 10</text>
    </svg>
  )
}

export default function ExecutiveSummaryTab({ data }: { data: EvaluationResult }) {
  const radarData = data.scores.map(s => ({ subject: s.label, score: s.score, fullMark: 10 }))

  const kpis = [
    { label: 'Total Population', value: data.data.demographics.totalPopulation.toLocaleString(), sub: '10-mile trade area' },
    { label: 'NPV',              value: `$${(data.data.financial.npv / 1_000).toFixed(0)}K`,   sub: 'at 10% discount rate' },
    { label: 'IRR',              value: `${data.data.financial.irr.toFixed(1)}%`,               sub: 'internal rate of return' },
    { label: 'Payback',          value: `${data.data.financial.paybackYears.toFixed(1)} yrs`,   sub: 'break-even period' },
    { label: 'Competitors',      value: `${data.data.competition.competitors.length}`,           sub: 'in trade area' },
    { label: 'Monthly Referrals',value: `~${data.data.referrals.estimatedMonthlyReferrals}`,    sub: 'estimated at ramp' },
  ]

  const verdict = data.compositeScore >= 8 ? { text: 'STRONG BUY', color: '#10b981' }
               : data.compositeScore >= 6 ? { text: 'PROCEED',    color: '#00b4d8' }
               : data.compositeScore >= 4 ? { text: 'CAUTION',    color: '#f59e0b' }
               : { text: 'AVOID', color: '#ef4444' }

  return (
    <div className="space-y-8">
      {/* Composite + Verdict */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-6 flex flex-col items-center justify-center">
          <Gauge score={data.compositeScore} />
          <div className="mt-2 px-4 py-1.5 rounded-full text-sm font-bold" style={{ backgroundColor: `${verdict.color}20`, color: verdict.color }}>
            {verdict.text}
          </div>
          <p className="text-slate-500 text-xs mt-2">Composite Site Score</p>
        </div>

        {/* Radar */}
        <div className="md:col-span-2 bg-[#1a1d26] border border-[#2c3047] rounded-xl p-6">
          <h3 className="text-slate-400 text-sm font-medium mb-4">Score Profile</h3>
          <ResponsiveContainer width="100%" height={220}>
            <RadarChart data={radarData}>
              <PolarGrid stroke="#2c3047" />
              <PolarAngleAxis dataKey="subject" tick={{ fill: '#8892a4', fontSize: 11 }} />
              <Radar dataKey="score" stroke="#00b4d8" fill="#00b4d8" fillOpacity={0.15} strokeWidth={2} />
              <Tooltip contentStyle={{ background: '#1a1d26', border: '1px solid #2c3047', borderRadius: 8 }} labelStyle={{ color: '#e2e8f0' }} itemStyle={{ color: '#00b4d8' }} />
            </RadarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {kpis.map(k => (
          <div key={k.label} className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-4">
            <div className="text-[#00b4d8] text-xl font-bold">{k.value}</div>
            <div className="text-slate-200 text-xs font-medium mt-1">{k.label}</div>
            <div className="text-slate-500 text-xs mt-0.5">{k.sub}</div>
          </div>
        ))}
      </div>

      {/* Category breakdown */}
      <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-6">
        <h3 className="text-slate-200 font-semibold mb-5">Category Breakdown</h3>
        <div className="space-y-4">
          {data.scores.map(s => (
            <div key={s.category}>
              <div className="flex items-center justify-between mb-1.5">
                <div>
                  <span className="text-slate-300 text-sm font-medium">{s.label}</span>
                  <span className="text-slate-600 text-xs ml-2">({(s.weight * 100).toFixed(0)}% weight)</span>
                </div>
                <span className="text-sm font-bold" style={{ color: scoreColor(s.score) }}>{s.score}/10</span>
              </div>
              <div className="h-2 bg-[#2c3047] rounded-full overflow-hidden">
                <div className="h-full rounded-full transition-all" style={{ width: `${s.score * 10}%`, backgroundColor: scoreColor(s.score) }} />
              </div>
              <ul className="mt-1.5 space-y-0.5">
                {s.signals.map((sig, i) => (
                  <li key={i} className="text-slate-500 text-xs flex items-start gap-1.5">
                    <span className="text-slate-700 mt-0.5">·</span> {sig}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
