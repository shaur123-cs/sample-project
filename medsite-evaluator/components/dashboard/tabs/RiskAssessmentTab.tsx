'use client'
import type { EvaluationResult, RiskFactor } from '@/lib/types'

const LEVEL_RANK = { Low: 1, Medium: 2, High: 3 }
const LEVEL_COLOR = { Low: '#10b981', Medium: '#f59e0b', High: '#ef4444' }
const LEVEL_BG = { Low: '#10b98120', Medium: '#f59e0b20', High: '#ef444420' }

function RiskBadge({ level }: { level: 'Low' | 'Medium' | 'High' }) {
  return (
    <span className="text-xs font-semibold px-2.5 py-1 rounded-full" style={{ color: LEVEL_COLOR[level], background: LEVEL_BG[level] }}>
      {level}
    </span>
  )
}

function riskScore(r: RiskFactor) {
  return LEVEL_RANK[r.likelihood] * LEVEL_RANK[r.impact]
}

export default function RiskAssessmentTab({ data }: { data: EvaluationResult }) {
  const risks = [...data.data.risks].sort((a, b) => riskScore(b) - riskScore(a))

  const highCount   = risks.filter(r => riskScore(r) >= 6).length
  const mediumCount = risks.filter(r => riskScore(r) >= 3 && riskScore(r) < 6).length
  const lowCount    = risks.filter(r => riskScore(r) < 3).length

  return (
    <div className="space-y-6">
      {/* Summary */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-red-900/10 border border-red-500/20 rounded-xl p-5">
          <div className="text-3xl font-bold text-red-400">{highCount}</div>
          <div className="text-slate-300 text-sm font-medium mt-1">High Priority Risks</div>
          <div className="text-slate-500 text-xs mt-0.5">Require immediate mitigation</div>
        </div>
        <div className="bg-amber-900/10 border border-amber-500/20 rounded-xl p-5">
          <div className="text-3xl font-bold text-amber-400">{mediumCount}</div>
          <div className="text-slate-300 text-sm font-medium mt-1">Medium Priority Risks</div>
          <div className="text-slate-500 text-xs mt-0.5">Monitor and plan response</div>
        </div>
        <div className="bg-emerald-900/10 border border-emerald-500/20 rounded-xl p-5">
          <div className="text-3xl font-bold text-emerald-400">{lowCount}</div>
          <div className="text-slate-300 text-sm font-medium mt-1">Low Priority Risks</div>
          <div className="text-slate-500 text-xs mt-0.5">Standard monitoring</div>
        </div>
      </div>

      {/* Risk matrix visual */}
      <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-6">
        <h3 className="text-slate-200 font-semibold mb-4">Risk Matrix</h3>
        <div className="grid grid-cols-4 gap-2 text-xs">
          {/* Header row */}
          <div className="text-slate-500 text-right pr-2 flex items-end pb-1">Likelihood →</div>
          {['Low Impact', 'Med Impact', 'High Impact'].map(h => (
            <div key={h} className="text-slate-500 text-center pb-1">{h}</div>
          ))}
          {/* Matrix rows */}
          {(['High', 'Medium', 'Low'] as const).map(likelihood => (
            <>
              <div key={`l-${likelihood}`} className="text-slate-500 text-right pr-2 flex items-center">{likelihood}</div>
              {(['Low', 'Medium', 'High'] as const).map(impact => {
                const score = LEVEL_RANK[likelihood] * LEVEL_RANK[impact]
                const cellRisks = risks.filter(r => r.likelihood === likelihood && r.impact === impact)
                const bgColor = score >= 6 ? '#ef444415' : score >= 3 ? '#f59e0b10' : '#10b98110'
                const borderColor = score >= 6 ? '#ef4444' : score >= 3 ? '#f59e0b' : '#10b981'
                return (
                  <div key={`${likelihood}-${impact}`} className="rounded-lg p-2 min-h-[60px] border"
                    style={{ background: bgColor, borderColor: `${borderColor}40` }}>
                    {cellRisks.map(r => (
                      <div key={r.description} className="text-slate-400 text-xs leading-tight">{r.category}</div>
                    ))}
                  </div>
                )
              })}
            </>
          ))}
        </div>
      </div>

      {/* Risk register */}
      <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-6">
        <h3 className="text-slate-200 font-semibold mb-5">Risk Register</h3>
        <div className="space-y-4">
          {risks.map((r, i) => (
            <div key={i} className="border border-[#2c3047] rounded-xl p-5">
              <div className="flex items-start justify-between gap-4 mb-3">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs text-slate-500 uppercase tracking-wider">{r.category}</span>
                  </div>
                  <div className="text-slate-200 font-medium">{r.description}</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <div className="text-right text-xs">
                    <div className="text-slate-500 mb-0.5">Likelihood</div>
                    <RiskBadge level={r.likelihood} />
                  </div>
                  <div className="text-right text-xs">
                    <div className="text-slate-500 mb-0.5">Impact</div>
                    <RiskBadge level={r.impact} />
                  </div>
                </div>
              </div>
              <div className="bg-[#16191f] rounded-lg px-4 py-3">
                <div className="text-slate-500 text-xs mb-1">Mitigation Strategy</div>
                <div className="text-slate-300 text-sm">{r.mitigationStrategy}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
