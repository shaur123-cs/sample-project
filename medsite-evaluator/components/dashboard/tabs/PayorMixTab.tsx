'use client'
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from 'recharts'
import type { EvaluationResult } from '@/lib/types'

const PIE_COLORS = ['#00b4d8', '#3b82f6', '#8b5cf6', '#6b7280']

export default function PayorMixTab({ data }: { data: EvaluationResult }) {
  const p = data.data.payor

  const pieData = p.distribution.map(d => ({ name: d.payor, value: d.percentage }))

  return (
    <div className="space-y-6">
      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-5">
          <div className="text-2xl font-bold text-[#00b4d8]">{p.commercialRate}%</div>
          <div className="text-slate-300 text-sm font-medium mt-1">Commercial Insurance</div>
          <div className="text-slate-500 text-xs mt-0.5">Highest reimbursement tier</div>
        </div>
        <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-5">
          <div className="text-2xl font-bold text-blue-400">{p.medicareRate}%</div>
          <div className="text-slate-300 text-sm font-medium mt-1">Medicare</div>
          <div className="text-slate-500 text-xs mt-0.5">Age 65+ beneficiaries</div>
        </div>
        <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-5">
          <div className="text-2xl font-bold text-purple-400">{p.medicaidRate}%</div>
          <div className="text-slate-300 text-sm font-medium mt-1">Medicaid</div>
          <div className="text-slate-500 text-xs mt-0.5">Lowest reimbursement</div>
        </div>
        <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-5">
          <div className="text-2xl font-bold text-emerald-400">{p.blendedReimbursementRate}/10</div>
          <div className="text-slate-300 text-sm font-medium mt-1">Blended Reimb. Index</div>
          <div className="text-slate-500 text-xs mt-0.5">Weighted payor quality</div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Pie chart */}
        <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-6">
          <h3 className="text-slate-200 font-semibold mb-4">Payor Distribution</h3>
          <ResponsiveContainer width="100%" height={280}>
            <PieChart>
              <Pie data={pieData} cx="50%" cy="50%" innerRadius={70} outerRadius={110}
                dataKey="value" paddingAngle={3}
                label={({ name, value }) => `${value}%`}
                labelLine={false}
              >
                {pieData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
              </Pie>
              <Tooltip
                contentStyle={{ background: '#1a1d26', border: '1px solid #2c3047', borderRadius: 8 }}
                formatter={(v: number) => [`${v}%`]}
                labelStyle={{ color: '#e2e8f0' }}
              />
              <Legend wrapperStyle={{ color: '#8892a4', fontSize: 12 }} />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Reimbursement rates */}
        <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-6">
          <h3 className="text-slate-200 font-semibold mb-5">Reimbursement Index by Payor</h3>
          <div className="space-y-4">
            {p.distribution.map((d, i) => (
              <div key={d.payor}>
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: PIE_COLORS[i] }} />
                    <span className="text-slate-300 text-sm">{d.payor}</span>
                  </div>
                  <span className="text-slate-400 text-sm font-medium">{d.reimbursementIndex}/10</span>
                </div>
                <div className="h-2 bg-[#2c3047] rounded-full overflow-hidden">
                  <div className="h-full rounded-full" style={{ width: `${d.reimbursementIndex * 10}%`, backgroundColor: PIE_COLORS[i] }} />
                </div>
                <div className="flex items-center justify-between mt-0.5">
                  <span className="text-slate-600 text-xs">{d.percentage}% of volume</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Assessment */}
      <div className="bg-emerald-900/10 border border-emerald-500/20 rounded-xl p-5">
        <h4 className="text-emerald-400 font-semibold text-sm mb-2">Payor Mix Assessment</h4>
        <p className="text-slate-400 text-sm leading-relaxed">
          A {p.commercialRate}% commercial insurance rate is well above the national clinic average (~52%).
          This favorable payor mix supports strong per-visit revenue and reduces dependence on
          government reimbursement rate changes. The blended reimbursement index of {p.blendedReimbursementRate}/10
          reflects an excellent revenue quality profile for this market.
        </p>
      </div>
    </div>
  )
}
