'use client'
import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import type { EvaluationResult, SubscriptionTier } from '@/lib/types'
import { DASHBOARD_TABS, canAccessTab } from '@/lib/types'

import ExecutiveSummaryTab  from '@/components/dashboard/tabs/ExecutiveSummaryTab'
import MarketDemandTab      from '@/components/dashboard/tabs/MarketDemandTab'
import CompetitionTab       from '@/components/dashboard/tabs/CompetitionTab'
import ReferralNetworkTab   from '@/components/dashboard/tabs/ReferralNetworkTab'
import FinancialModelingTab from '@/components/dashboard/tabs/FinancialModelingTab'
import SiteAccessTab        from '@/components/dashboard/tabs/SiteAccessTab'
import RegulatoryTab        from '@/components/dashboard/tabs/RegulatoryTab'
import WorkforceTab         from '@/components/dashboard/tabs/WorkforceTab'
import PayorMixTab          from '@/components/dashboard/tabs/PayorMixTab'
import GrowthProjectionsTab from '@/components/dashboard/tabs/GrowthProjectionsTab'
import RiskAssessmentTab    from '@/components/dashboard/tabs/RiskAssessmentTab'
import AIRecommendationsTab from '@/components/dashboard/tabs/AIRecommendationsTab'

const TAB_COMPONENTS: Record<string, React.ComponentType<{ data: EvaluationResult }>> = {
  executive:   ExecutiveSummaryTab,
  market:      MarketDemandTab,
  competition: CompetitionTab,
  referrals:   ReferralNetworkTab,
  financial:   FinancialModelingTab,
  site:        SiteAccessTab,
  regulatory:  RegulatoryTab,
  workforce:   WorkforceTab,
  payor:       PayorMixTab,
  growth:      GrowthProjectionsTab,
  risk:        RiskAssessmentTab,
  ai:          AIRecommendationsTab,
}

function scoreColor(s: number) {
  if (s >= 8) return '#10b981'
  if (s >= 6) return '#00b4d8'
  if (s >= 4) return '#f59e0b'
  return '#ef4444'
}

function scoreLabel(s: number) {
  if (s >= 8) return 'Excellent'
  if (s >= 6) return 'Good'
  if (s >= 4) return 'Fair'
  return 'Poor'
}

export default function ResultsPage() {
  const { id } = useParams<{ id: string }>()
  const [evaluation, setEvaluation] = useState<EvaluationResult | null>(null)
  const [userTier, setUserTier] = useState<SubscriptionTier>('PRO')
  const [activeTab, setActiveTab] = useState('executive')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    fetch(`/api/evaluations/${id}`)
      .then(r => r.json())
      .then(d => {
        if (d.error) setError(d.error)
        else setEvaluation(d.evaluation)
      })
      .catch(() => setError('Failed to load evaluation'))
      .finally(() => setLoading(false))

    if (id !== 'demo') {
      fetch('/api/auth/me').then(r => r.json()).then(d => {
        if (d.user?.tier) setUserTier(d.user.tier)
      }).catch(() => {})
    }
  }, [id])

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0f1117] flex items-center justify-center">
        <div className="text-slate-400 text-sm">Loading evaluation…</div>
      </div>
    )
  }

  if (error || !evaluation) {
    return (
      <div className="min-h-screen bg-[#0f1117] flex items-center justify-center">
        <div className="text-red-400 text-sm">{error || 'Evaluation not found'}</div>
      </div>
    )
  }

  const score = evaluation.compositeScore
  const ActiveComponent = TAB_COMPONENTS[activeTab]

  return (
    <div className="min-h-screen bg-[#0f1117]">
      {/* Header */}
      <div className="bg-[#16191f] border-b border-[#2c3047] px-6 py-5">
        <div className="max-w-7xl mx-auto">
          {evaluation.isMockData && (
            <div className="inline-flex items-center gap-2 bg-amber-900/20 border border-amber-500/30 text-amber-400 text-xs px-3 py-1 rounded-full mb-4">
              <span>DEMO DATA</span> — Mock values. Connect real APIs for live scoring.
            </div>
          )}
          <div className="flex items-start justify-between flex-wrap gap-4">
            <div>
              <h1 className="text-xl font-bold text-slate-200">{evaluation.siteName}</h1>
              <p className="text-slate-400 text-sm mt-1">{evaluation.specialty} · {evaluation.city}, {evaluation.state}</p>
            </div>
            <div className="text-right">
              <div className="text-4xl font-bold" style={{ color: scoreColor(score) }}>{score.toFixed(1)}</div>
              <div className="text-slate-400 text-sm">{scoreLabel(score)} · Composite Score /10</div>
            </div>
          </div>

          {/* Mini score bars */}
          <div className="mt-5 grid grid-cols-4 md:grid-cols-8 gap-3">
            {evaluation.scores.map(s => (
              <div key={s.category} className="min-w-0">
                <div className="text-xs text-slate-500 truncate mb-1">{s.label}</div>
                <div className="flex items-center gap-1.5">
                  <div className="h-1.5 flex-1 bg-[#2c3047] rounded-full overflow-hidden">
                    <div className="h-full rounded-full" style={{ width: `${s.score * 10}%`, backgroundColor: scoreColor(s.score) }} />
                  </div>
                  <span className="text-xs font-medium shrink-0" style={{ color: scoreColor(s.score) }}>{s.score}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Tab bar */}
      <div className="bg-[#16191f] border-b border-[#2c3047] px-6 sticky top-14 z-40">
        <div className="max-w-7xl mx-auto overflow-x-auto">
          <div className="flex items-center gap-0 min-w-max">
            {DASHBOARD_TABS.map(tab => {
              const locked = !canAccessTab(userTier, tab.minTier)
              return (
                <button
                  key={tab.id}
                  onClick={() => !locked && setActiveTab(tab.id)}
                  className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                    activeTab === tab.id
                      ? 'border-[#00b4d8] text-[#00b4d8]'
                      : locked
                        ? 'border-transparent text-slate-600 cursor-not-allowed'
                        : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                  {locked && <span className="ml-1 text-xs">🔒</span>}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* Tab content */}
      <div className="max-w-7xl mx-auto px-6 py-8">
        {ActiveComponent && <ActiveComponent data={evaluation} />}
      </div>
    </div>
  )
}
