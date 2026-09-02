'use client'
import {
  ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend,
} from 'recharts'
import type { EvaluationResult } from '@/lib/types'

function fmt(n: number) { return `$${(n / 1_000_000).toFixed(2)}M` }

export default function GrowthProjectionsTab({ data }: { data: EvaluationResult }) {
  const gp = data.data.growthProjections

  const chartData = gp.map(g => ({
    year: g.year,
    'Projected Revenue': g.projectedRevenue / 1_000,
    'Market Share (%)': g.marketShare,
    'Demand Index': g.demandIndex,
  }))

  return (
    <div className="space-y-6">
      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-5">
          <div className="text-2xl font-bold text-[#00b4d8]">{gp[gp.length - 1].marketShare}%</div>
          <div className="text-slate-300 text-sm font-medium mt-1">Year 5 Market Share</div>
          <div className="text-slate-500 text-xs mt-0.5">from {gp[0].marketShare}% at launch</div>
        </div>
        <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-5">
          <div className="text-2xl font-bold text-emerald-400">{fmt(gp[gp.length - 1].projectedRevenue)}</div>
          <div className="text-slate-300 text-sm font-medium mt-1">Year 5 Revenue</div>
          <div className="text-slate-500 text-xs mt-0.5">vs. {fmt(gp[0].projectedRevenue)} Year 1</div>
        </div>
        <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-5">
          <div className="text-2xl font-bold text-slate-200">{gp[gp.length - 1].projectedVisits.toLocaleString()}</div>
          <div className="text-slate-300 text-sm font-medium mt-1">Year 5 Visits</div>
          <div className="text-slate-500 text-xs mt-0.5">patient visits per year</div>
        </div>
        <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-5">
          <div className="text-2xl font-bold text-purple-400">{gp[gp.length - 1].demandIndex}</div>
          <div className="text-slate-300 text-sm font-medium mt-1">Year 5 Demand Index</div>
          <div className="text-slate-500 text-xs mt-0.5">baseline 100 at open</div>
        </div>
      </div>

      {/* Revenue + Market Share chart */}
      <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-6">
        <h3 className="text-slate-200 font-semibold mb-1">5-Year Growth Trajectory</h3>
        <p className="text-slate-500 text-sm mb-5">Revenue ($000s) on left axis; market share (%) on right axis</p>
        <ResponsiveContainer width="100%" height={280}>
          <ComposedChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="year" tick={{ fill: '#8892a4', fontSize: 12 }} />
            <YAxis yAxisId="rev" tickFormatter={v => `$${v}K`} tick={{ fill: '#8892a4', fontSize: 12 }} />
            <YAxis yAxisId="share" orientation="right" tickFormatter={v => `${v}%`} tick={{ fill: '#8892a4', fontSize: 12 }} />
            <Tooltip
              contentStyle={{ background: '#1a1d26', border: '1px solid #2c3047', borderRadius: 8 }}
              labelStyle={{ color: '#e2e8f0' }}
            />
            <Legend wrapperStyle={{ color: '#8892a4', fontSize: 12 }} />
            <Bar yAxisId="rev" dataKey="Projected Revenue" fill="#1e3a4a" radius={[4, 4, 0, 0]} />
            <Line yAxisId="rev" dataKey="Projected Revenue" stroke="#00b4d8" strokeWidth={2} dot={{ fill: '#00b4d8', r: 4 }} />
            <Line yAxisId="share" dataKey="Market Share (%)" stroke="#10b981" strokeWidth={2} strokeDasharray="5 3" dot={{ fill: '#10b981', r: 4 }} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* Projection table */}
      <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-6">
        <h3 className="text-slate-200 font-semibold mb-5">Year-by-Year Projections</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-500 text-xs uppercase tracking-wider border-b border-[#2c3047]">
                <th className="pb-3 pr-6">Year</th>
                <th className="pb-3 pr-6 text-right">Demand Index</th>
                <th className="pb-3 pr-6 text-right">Market Share</th>
                <th className="pb-3 pr-6 text-right">Patient Visits</th>
                <th className="pb-3 text-right">Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2c3047]">
              {gp.map(g => (
                <tr key={g.year}>
                  <td className="py-3 pr-6 text-slate-300 font-medium">{g.year}</td>
                  <td className="py-3 pr-6 text-right text-slate-400">{g.demandIndex}</td>
                  <td className="py-3 pr-6 text-right text-[#00b4d8]">{g.marketShare}%</td>
                  <td className="py-3 pr-6 text-right text-slate-300">{g.projectedVisits.toLocaleString()}</td>
                  <td className="py-3 text-right text-emerald-400 font-medium">{fmt(g.projectedRevenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-slate-600 text-xs mt-3">
          Market share growth assumes active referral development and no major new competitive entrants.
          Demand index baseline 100 = projected population-adjusted demand at site opening.
        </p>
      </div>
    </div>
  )
}
