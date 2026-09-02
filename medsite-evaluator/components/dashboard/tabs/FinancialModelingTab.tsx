'use client'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, ReferenceLine, Legend,
} from 'recharts'
import type { EvaluationResult } from '@/lib/types'

function fmt(n: number) {
  if (Math.abs(n) >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`
  return `$${(n / 1_000).toFixed(0)}K`
}

export default function FinancialModelingTab({ data }: { data: EvaluationResult }) {
  const f = data.data.financial
  const yearCount = f.projections.length

  const irrGood = f.irr >= 15
  const npvGood = f.npv > 0

  const projData = f.projections.map(p => ({
    year: `Yr ${p.year}`,
    Revenue: p.revenue / 1_000,
    Expenses: p.expenses / 1_000,
    EBITDA: p.ebitda / 1_000,
  }))

  const cashFlowData = f.projections.map(p => ({
    year: `Yr ${p.year}`,
    'Cumulative Cash Flow': p.cumulativeCashFlow / 1_000,
  }))

  return (
    <div className="space-y-6">
      {/* Initial investment banner */}
      {f.initialInvestment > 0 && (
        <div className="bg-[#16191f] border border-[#2c3047] rounded-xl px-5 py-4 flex items-center justify-between">
          <div>
            <div className="text-slate-300 text-sm font-medium">Initial Investment (Build-out + Equipment)</div>
            <div className="text-slate-500 text-xs mt-0.5">Deducted from cumulative cash flow — clinic must recover this before true payback</div>
          </div>
          <div className="text-2xl font-bold text-red-400">{fmt(f.initialInvestment)}</div>
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'NPV (10% rate)', value: fmt(f.npv),                        good: npvGood,  note: npvGood ? 'Positive — proceed' : 'Negative — review assumptions' },
          { label: 'IRR',            value: `${f.irr.toFixed(1)}%`,             good: irrGood,  note: irrGood ? 'Exceeds 15% hurdle' : 'Below 15% hurdle rate' },
          { label: 'Payback Period', value: `${f.paybackYears} yrs`,            good: f.paybackYears < 5, note: `Months to recover full investment: ${f.breakEvenMonths}` },
          { label: 'Yr 1 EBITDA',   value: fmt(f.projections[0].ebitda),        good: f.projections[0].ebitda > 0, note: 'At 60% capacity ramp (Year 1)' },
        ].map(k => (
          <div key={k.label} className={`bg-[#1a1d26] border rounded-xl p-5 ${k.good ? 'border-[#2c3047]' : 'border-amber-500/30'}`}>
            <div className={`text-2xl font-bold ${k.good ? 'text-[#00b4d8]' : 'text-amber-400'}`}>{k.value}</div>
            <div className="text-slate-200 text-sm font-medium mt-1">{k.label}</div>
            <div className={`text-xs mt-0.5 ${k.good ? 'text-slate-500' : 'text-amber-500'}`}>{k.note}</div>
          </div>
        ))}
      </div>

      {/* Revenue / EBITDA chart */}
      <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-6">
        <h3 className="text-slate-200 font-semibold mb-1">{yearCount}-Year P&L Projection</h3>
        <p className="text-slate-500 text-sm mb-5">Revenue, operating expenses, and EBITDA ($000s) · 60%/80%/100% capacity ramp years 1–3</p>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={projData} barGap={4}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="year" tick={{ fill: '#8892a4', fontSize: 12 }} />
            <YAxis tickFormatter={v => `$${v}K`} tick={{ fill: '#8892a4', fontSize: 12 }} />
            <Tooltip
              contentStyle={{ background: '#1a1d26', border: '1px solid #2c3047', borderRadius: 8 }}
              formatter={(v: number, name) => [`$${v.toLocaleString()}K`, name]}
              labelStyle={{ color: '#e2e8f0' }}
            />
            <Legend wrapperStyle={{ color: '#8892a4', fontSize: 12 }} />
            <Bar dataKey="Revenue"  fill="#00b4d8" radius={[4, 4, 0, 0]} />
            <Bar dataKey="Expenses" fill="#334155" radius={[4, 4, 0, 0]} />
            <Bar dataKey="EBITDA"   fill="#10b981" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Cumulative cash flow */}
      <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-6">
        <h3 className="text-slate-200 font-semibold mb-1">Cumulative Cash Flow</h3>
        <p className="text-slate-500 text-sm mb-5">Break-even occurs when curve crosses $0 ($000s)</p>
        <ResponsiveContainer width="100%" height={200}>
          <LineChart data={cashFlowData}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="year" tick={{ fill: '#8892a4', fontSize: 12 }} />
            <YAxis tickFormatter={v => `$${v}K`} tick={{ fill: '#8892a4', fontSize: 12 }} />
            <Tooltip contentStyle={{ background: '#1a1d26', border: '1px solid #2c3047', borderRadius: 8 }}
              formatter={(v: number) => [`$${v.toLocaleString()}K`]}
              labelStyle={{ color: '#e2e8f0' }} itemStyle={{ color: '#00b4d8' }} />
            <ReferenceLine y={0} stroke="#ef4444" strokeDasharray="4 4" label={{ value: 'Break-even', fill: '#ef4444', fontSize: 11 }} />
            <Line dataKey="Cumulative Cash Flow" stroke="#00b4d8" strokeWidth={2} dot={{ fill: '#00b4d8', r: 4 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Revenue by payor */}
      <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-6">
        <h3 className="text-slate-200 font-semibold mb-5">Year 3+ Revenue by Payor</h3>
        <div className="space-y-3">
          {f.revenueByPayor.map(p => (
            <div key={p.payor} className="flex items-center gap-4">
              <div className="w-36 text-slate-400 text-sm">{p.payor}</div>
              <div className="flex-1 h-6 bg-[#2c3047] rounded-full overflow-hidden">
                <div className="h-full bg-[#00b4d8] rounded-full flex items-center pl-3"
                  style={{ width: `${(p.amount / f.annualRevenue) * 100}%` }}>
                  <span className="text-white text-xs font-medium whitespace-nowrap">{fmt(p.amount)}</span>
                </div>
              </div>
              <div className="w-12 text-right text-slate-400 text-sm">{((p.amount / f.annualRevenue) * 100).toFixed(0)}%</div>
            </div>
          ))}
        </div>
      </div>

      {/* Projection table */}
      <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-6">
        <h3 className="text-slate-200 font-semibold mb-5">Detailed Projections</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-500 text-xs uppercase tracking-wider border-b border-[#2c3047]">
                <th className="pb-3 pr-6">Year</th>
                <th className="pb-3 pr-6 text-right">Revenue</th>
                <th className="pb-3 pr-6 text-right">Expenses</th>
                <th className="pb-3 pr-6 text-right">EBITDA</th>
                <th className="pb-3 text-right">Cum. Cash Flow</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2c3047]">
              {f.projections.map(p => (
                <tr key={p.year}>
                  <td className="py-3 pr-6 text-slate-300 font-medium">Year {p.year}</td>
                  <td className="py-3 pr-6 text-right text-slate-300">{fmt(p.revenue)}</td>
                  <td className="py-3 pr-6 text-right text-slate-400">{fmt(p.expenses)}</td>
                  <td className={`py-3 pr-6 text-right font-medium ${p.ebitda >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>{fmt(p.ebitda)}</td>
                  <td className={`py-3 text-right font-medium ${p.cumulativeCashFlow >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>{fmt(p.cumulativeCashFlow)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-slate-600 text-xs mt-3">
          {data.isMockData
            ? '* Based on demo data. Enter your actual practice inputs in the evaluation form to see your real projections.'
            : '* Based on your inputs. Revenue uses a 60%/80%/100% ramp for years 1–3, then compounds at your growth rate.'}
        </p>
      </div>
    </div>
  )
}
