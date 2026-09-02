'use client'
import type { EvaluationResult } from '@/lib/types'

const STATUS_STYLES = {
  Required: 'bg-amber-900/20 text-amber-400 border-amber-500/30',
  Optional: 'bg-blue-900/20 text-blue-400 border-blue-500/30',
  'N/A':    'bg-[#2c3047] text-slate-500 border-[#2c3047]',
}

export default function RegulatoryTab({ data }: { data: EvaluationResult }) {
  const r = data.data.regulatory
  const regScore = data.scores.find(s => s.category === 'regulatory')

  const complexityColor = {
    Low:      '#10b981',
    Moderate: '#f59e0b',
    High:     '#ef4444',
  }[r.licensingComplexity]

  const totalDays = r.requirements.reduce((acc, req) => Math.max(acc, req.timelineDays), 0)

  return (
    <div className="space-y-6">
      {/* Summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-5">
          <div className="text-2xl font-bold" style={{ color: complexityColor }}>{r.licensingComplexity}</div>
          <div className="text-slate-300 text-sm font-medium mt-1">Licensing Complexity</div>
          <div className="text-slate-500 text-xs mt-0.5">State: {r.state}</div>
        </div>
        <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-5">
          <div className="text-2xl font-bold text-slate-200">{r.estimatedDaysToOpen}</div>
          <div className="text-slate-300 text-sm font-medium mt-1">Est. Days to License</div>
          <div className="text-slate-500 text-xs mt-0.5">Calendar days from application</div>
        </div>
        <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-5">
          <div className="text-2xl font-bold" style={{ color: r.certificateOfNeed ? '#ef4444' : '#10b981' }}>
            {r.certificateOfNeed ? 'Yes' : 'No'}
          </div>
          <div className="text-slate-300 text-sm font-medium mt-1">Certificate of Need</div>
          <div className="text-slate-500 text-xs mt-0.5">{r.certificateOfNeed ? 'CON required — adds 6–18 months' : 'No CON in this state'}</div>
        </div>
        <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-5">
          <div className="text-2xl font-bold text-[#00b4d8]">{regScore?.score.toFixed(1)}</div>
          <div className="text-slate-300 text-sm font-medium mt-1">Regulatory Score</div>
          <div className="text-slate-500 text-xs mt-0.5">out of 10</div>
        </div>
      </div>

      {/* Requirements table */}
      <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-6">
        <h3 className="text-slate-200 font-semibold mb-5">Licensing Requirements Checklist</h3>
        <div className="space-y-0 divide-y divide-[#2c3047]">
          {r.requirements.map(req => (
            <div key={req.item} className="flex items-center justify-between py-4">
              <div className="flex items-center gap-3">
                <div className={`w-2 h-2 rounded-full ${req.status === 'Required' ? 'bg-amber-400' : req.status === 'Optional' ? 'bg-blue-400' : 'bg-slate-700'}`} />
                <div>
                  <div className="text-slate-300 text-sm font-medium">{req.item}</div>
                  {req.timelineDays > 0 && <div className="text-slate-500 text-xs mt-0.5">Est. {req.timelineDays} days</div>}
                </div>
              </div>
              <span className={`text-xs font-medium px-2.5 py-1 rounded-full border ${STATUS_STYLES[req.status]}`}>{req.status}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Timeline visualization */}
      <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-6">
        <h3 className="text-slate-200 font-semibold mb-5">Licensing Timeline</h3>
        <div className="relative">
          {/* Track */}
          <div className="absolute left-3 top-0 bottom-0 w-px bg-[#2c3047]" />
          <div className="space-y-6 pl-10">
            {[
              { week: 'Week 1–2',  milestone: 'Engage healthcare attorney; begin license applications', critical: true },
              { week: 'Week 3–6',  milestone: `Submit ${r.state} healthcare facility license + DEA registration`, critical: true },
              { week: 'Week 4–8',  milestone: 'Begin Medicare / Medicaid enrollment (CMS Form 855)', critical: true },
              { week: 'Week 6–10', milestone: 'Obtain liability insurance; credentialing begins', critical: false },
              { week: 'Week 10–14',milestone: 'Facility inspection (if required)', critical: false },
              { week: 'Week 14–18',milestone: 'CMS enrollment approval + go-live authorization', critical: true },
            ].map(m => (
              <div key={m.week} className="relative">
                <div className={`absolute -left-7 w-3 h-3 rounded-full border-2 ${m.critical ? 'bg-[#00b4d8] border-[#00b4d8]' : 'bg-[#1a1d26] border-[#2c3047]'}`} />
                <div className="text-slate-500 text-xs mb-0.5">{m.week}</div>
                <div className={`text-sm ${m.critical ? 'text-slate-200' : 'text-slate-400'}`}>{m.milestone}</div>
              </div>
            ))}
          </div>
        </div>
        <p className="text-slate-600 text-xs mt-6">
          {r.certificateOfNeed
            ? `${r.state} requires a Certificate of Need for certain facility types — plan for an additional 6–18 months in your timeline.`
            : `${r.state} does not require a Certificate of Need — a significant regulatory advantage over CON states like FL, GA, and VA.`}
        </p>
      </div>
    </div>
  )
}
