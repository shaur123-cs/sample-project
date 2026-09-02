'use client'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import type { EvaluationResult } from '@/lib/types'

export default function ReferralNetworkTab({ data }: { data: EvaluationResult }) {
  const r = data.data.referrals

  return (
    <div className="space-y-6">
      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'MDs within 5 miles',      value: r.physiciansWithin5Miles.toString(),          color: '#00b4d8' },
          { label: 'MDs within 10 miles',     value: r.physiciansWithin10Miles.toString(),         color: '#00b4d8' },
          { label: 'Nearby Hospitals',         value: r.nearbyHospitals.length.toString(),          color: '#10b981' },
          { label: 'Est. Monthly Referrals',   value: `~${r.estimatedMonthlyReferrals}`,            color: '#10b981' },
        ].map(k => (
          <div key={k.label} className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-5">
            <div className="text-3xl font-bold" style={{ color: k.color }}>{k.value}</div>
            <div className="text-slate-300 text-sm font-medium mt-1">{k.label}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Specialty breakdown */}
        <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-6">
          <h3 className="text-slate-200 font-semibold mb-5">Referring Physician Specialties</h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={r.specialtyBreakdown} layout="vertical" barSize={18}>
              <CartesianGrid strokeDasharray="3 3" horizontal={false} />
              <XAxis type="number" tick={{ fill: '#8892a4', fontSize: 11 }} />
              <YAxis dataKey="specialty" type="category" width={160} tick={{ fill: '#8892a4', fontSize: 11 }} />
              <Tooltip contentStyle={{ background: '#1a1d26', border: '1px solid #2c3047', borderRadius: 8 }}
                labelStyle={{ color: '#e2e8f0' }} itemStyle={{ color: '#00b4d8' }} />
              <Bar dataKey="count" fill="#00b4d8" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Hospitals */}
        <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-6">
          <h3 className="text-slate-200 font-semibold mb-5">Nearby Hospital Systems</h3>
          <div className="space-y-4">
            {r.nearbyHospitals.map(h => (
              <div key={h.name} className="border border-[#2c3047] rounded-lg p-4">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-slate-200 font-medium text-sm">{h.name}</div>
                    <div className="text-slate-500 text-xs mt-1">{h.beds} licensed beds</div>
                  </div>
                  <div className="text-right">
                    <div className="text-[#00b4d8] font-semibold">{h.distance} mi</div>
                    <div className="text-slate-500 text-xs">distance</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-5 pt-4 border-t border-[#2c3047]">
            <p className="text-slate-400 text-sm">
              Proximity to major hospital systems is a strong predictor of referral volume.
              Both systems are within 4 miles, enabling same-day consultation routing.
            </p>
          </div>
        </div>
      </div>

      {/* Referral ramp projection */}
      <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-6">
        <h3 className="text-slate-200 font-semibold mb-2">Referral Ramp Model</h3>
        <p className="text-slate-500 text-sm mb-5">Estimated monthly referrals by relationship-building phase</p>
        <div className="grid grid-cols-4 gap-4">
          {[
            { phase: 'Month 1–3',  referrals: 40,  desc: 'Cold outreach, first conversions' },
            { phase: 'Month 4–6',  referrals: 90,  desc: 'Growing trust, repeat referrers' },
            { phase: 'Month 7–12', referrals: 140, desc: 'Established relationships' },
            { phase: 'Yr 2+',      referrals: r.estimatedMonthlyReferrals, desc: 'Full ramp, sticky network' },
          ].map(p => (
            <div key={p.phase} className="text-center">
              <div className="text-2xl font-bold text-[#00b4d8]">{p.referrals}</div>
              <div className="text-slate-300 text-sm font-medium mt-1">{p.phase}</div>
              <div className="text-slate-500 text-xs mt-1">{p.desc}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
