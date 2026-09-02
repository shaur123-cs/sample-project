'use client'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
} from 'recharts'
import type { EvaluationResult } from '@/lib/types'
import type { MarketDemandDetail } from '@/lib/market-demand/types'

const AGE_COLORS: Record<string, string> = {
  '0–17':  '#334155',
  '18–34': '#334155',
  '35–44': '#334155',
  '45–54': '#00b4d8',
  '55–64': '#00b4d8',
  '65–74': '#00b4d8',
  '75+':   '#0077a8',
}

function scoreColor(s: number) {
  return s >= 7 ? '#10b981' : s >= 5 ? '#f59e0b' : '#ef4444'
}
function scoreLabel(s: number) {
  return s >= 7 ? 'Strong' : s >= 5 ? 'Moderate' : s >= 3 ? 'Fair' : 'Weak'
}
function confidenceColor(l: string) {
  return l === 'High' ? '#10b981' : l === 'Medium' ? '#f59e0b' : '#ef4444'
}

function KPI({ label, value, sub, highlight = false, warn = false }: {
  label: string; value: string; sub?: string; highlight?: boolean; warn?: boolean
}) {
  return (
    <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-5">
      <div className={`text-2xl font-bold ${warn ? 'text-amber-400' : highlight ? 'text-[#00b4d8]' : 'text-slate-200'}`}>{value}</div>
      <div className="text-slate-300 text-sm font-medium mt-1">{label}</div>
      {sub && <div className="text-slate-500 text-xs mt-0.5">{sub}</div>}
    </div>
  )
}

// National benchmarks — kept in sync with scorer.ts CDC_NATIONAL_BENCHMARKS.
// These are ONLY used to draw the benchmark line on the condition bar chart.
// Patient count estimates always come from local CDC data (never from this object).
const CDC_NATIONAL: Record<string, number> = {
  ARTHRITIS: 22.3, MOBILITY: 11.6, LPA: 25.3, OBESITY: 33.9, STROKE: 3.3,
  BPHIGH: 32.5, DIABETES: 11.6, DEPRESSION: 20.5, COPD: 7.2, CHD: 5.6, CASTHMA: 10.1,
  CSMOKING: 14.0, BPMED: 23.4,
}

function ConditionRow({ condition, rate, count, denominatorPopulation, benchmark, measureId, isLocalData }: {
  condition: string; rate: number; count: number; denominatorPopulation?: number
  benchmark?: number | null; measureId?: string; isLocalData: boolean
}) {
  if (!isLocalData) {
    // Never show national values as local estimates
    return (
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-slate-300 text-sm">{condition}</span>
          <span className="text-slate-600 text-xs italic">Local prevalence unavailable</span>
        </div>
        {benchmark && (
          <div className="text-slate-600 text-xs">National avg: {benchmark}% · CDC PLACES 2023/2025</div>
        )}
      </div>
    )
  }

  const localPct   = Math.min(100, rate * 2)
  const benchPct   = benchmark ? Math.min(100, benchmark * 2) : null
  const aboveBench = benchmark ? rate > benchmark : null
  // denomLabel uses the actual population CDC used for count estimation (stored per-condition)
  const denomLabel = denominatorPopulation ? `of ${denominatorPopulation.toLocaleString()} adults` : 'adults (18+)'

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-slate-300 text-sm">{condition}</span>
        <div className="text-right">
          <span className="text-[#00b4d8] font-semibold text-sm">~{count.toLocaleString()}</span>
          <span className="text-slate-500 text-xs ml-1.5">{denomLabel}</span>
          <span className="text-slate-400 text-xs ml-2">({rate}%</span>
          {benchmark && (
            <span className={`text-xs ml-1 ${aboveBench ? 'text-amber-400' : 'text-emerald-400'}`}>
              vs {benchmark}% nat&apos;l
            </span>
          )}
          <span className="text-slate-400 text-xs">)</span>
        </div>
      </div>
      <div className="relative h-2 bg-[#2c3047] rounded-full overflow-hidden">
        <div className="h-full bg-[#00b4d8] rounded-full transition-all" style={{ width: `${localPct}%` }} />
        {benchPct && (
          <div className="absolute top-0 bottom-0 w-px bg-slate-400/60" style={{ left: `${benchPct}%` }} />
        )}
      </div>
      {benchmark && (
        <div className="text-slate-600 text-xs">National avg: {benchmark}% · CDC PLACES 2023/2025 (adults 18+)</div>
      )}
    </div>
  )
}

export default function MarketDemandTab({ data }: { data: EvaluationResult }) {
  const d      = data.data.demographics
  const detail: MarketDemandDetail | undefined = (data.data as { marketDemandDetail?: MarketDemandDetail }).marketDemandDetail

  const marketScore = detail?.score ?? data.scores.find(s => s.category === 'marketDemand')?.score ?? 5
  const confidence  = detail?.confidence
  const narrative   = detail?.narrative ?? ''

  // ── Geography: single source of truth ──────────────────────────────────────
  // countyName = county that the analysis covers (ACS/CDC data geography)
  // siteCity   = the address the user entered — NOT the analysis geography
  const countyName  = detail?.geography?.countyName ?? (d as { countyName?: string }).countyName ?? 'County'
  const state       = detail?.geography?.state ?? ''
  const siteCity    = detail?.geography?.siteCity ?? ''
  const fips5       = detail?.geography?.fips5
  const countyLabel = state ? `${countyName}, ${state}` : countyName
  const siteLine    = siteCity && siteCity !== countyName ? `Site: ${siteCity}${state ? ', ' + state : ''}` : null

  // ── CDC status: single source of truth ─────────────────────────────────────
  // Every UI section reads from detail.cdcStatus — never from raw cdcSource
  const cdcStatus    = detail?.cdcStatus
  const cdcAvailable = cdcStatus?.available ?? (d.diseasePrevalence.length > 0)

  const targetAgeBands: string[] = detail?.targetAgeBands ?? ['45–54', '55–64', '65–74']
  const adultPop  = detail?.adultPopulation ?? (d as { adultPopulation?: number }).adultPopulation
  const growthPct = (d as { annualizedGrowthPct?: number | null }).annualizedGrowthPct
  const growthTrace = (d as { growthTrace?: { pop2019: number|null; pop2022: number; formula: string } }).growthTrace

  // ── Condition filtering: show exactly the measures used in the condition burden score ──
  // The scoring model weighs primary (0.7×) and secondary (0.3×) conditions.
  // The display must match this canonical set so the narrative count equals the display count.
  // CDC may return more conditions (COPD, CHD, etc.) that contribute nothing to the score —
  // those are excluded from display to avoid claiming they drive the market demand score.
  const primaryConditions   = detail?.primaryConditions   ?? []
  const secondaryConditions = detail?.secondaryConditions ?? []
  const scoredConditions    = [...primaryConditions, ...secondaryConditions]
  const displayConditions   = scoredConditions.length > 0 && d.diseasePrevalence.length > 0
    ? d.diseasePrevalence.filter(p => scoredConditions.includes(p.measureId ?? ''))
    : d.diseasePrevalence

  // ── CDC denominator — per-condition (may differ from Census adultPop) ───────
  // CDC PLACES uses its own adult population survey (totalpop18plus) which can differ
  // from Census ACS by several percent due to different data vintages.
  const cdcDenominator: number | null = displayConditions[0]?.denominatorPopulation ?? null
  const denominatorMismatch = cdcDenominator != null && adultPop != null && adultPop > 0
    && Math.abs(cdcDenominator - adultPop) / adultPop > 0.02

  // ── Income: only display if non-zero (0 = suppressed/unavailable) ──────────
  const income = d.medianHouseholdIncome
  const incomeDisplay = income > 0 ? `$${(income / 1000).toFixed(0)}K` : 'N/A'
  const incomeWarn    = income > 0 && income < 40_000  // suspiciously low for county-level

  return (
    <div className="space-y-6">
      {/* Score + Narrative header */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-5 md:col-span-1">
          <div className="text-slate-400 text-xs font-medium uppercase tracking-wider mb-2">Market Demand Score</div>
          <div className="flex items-end gap-3">
            <div className="text-5xl font-bold" style={{ color: scoreColor(marketScore) }}>{marketScore.toFixed(1)}</div>
            <div className="text-slate-400 text-lg mb-1">/10</div>
          </div>
          <div className="text-sm font-semibold mt-1" style={{ color: scoreColor(marketScore) }}>{scoreLabel(marketScore)}</div>
          {confidence && (
            <div className="mt-2 flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full" style={{ background: confidenceColor(confidence.level) }} />
              <span className="text-xs text-slate-400">
                Confidence: <span style={{ color: confidenceColor(confidence.level) }}>{confidence.level}</span>
                <span className="text-slate-600 ml-1">({Math.round(confidence.score * 100)}%)</span>
              </span>
            </div>
          )}
          {/* Geography info */}
          <div className="mt-3 pt-3 border-t border-[#2c3047] text-xs text-slate-500 space-y-0.5">
            <div>📍 {countyLabel}</div>
            {siteLine && <div className="text-slate-600">{siteLine}</div>}
            {fips5 && <div className="text-slate-700">FIPS {fips5}</div>}
          </div>
        </div>
        <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-5 md:col-span-2 flex items-center">
          {narrative ? (
            <p className="text-slate-300 text-sm leading-relaxed">{narrative}</p>
          ) : (
            <p className="text-slate-500 text-sm">Run an evaluation to see the market narrative.</p>
          )}
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <KPI
          label="County Population"
          value={d.totalPopulation.toLocaleString()}
          sub={`${countyLabel} · Census ACS 2022`}
          highlight
        />
        {/*
          Higher-Utilization Population — residents in specialty target age bands.
          CANONICAL SOURCE: detail.targetPopulation (scorer-computed from ageDistribution, includes 75+).
          demographics.targetPopulation is the legacy 45–74-only Census field — NEVER used here.
          Both value and sub must come from the same canonical detail object.
        */}
        <KPI
          label="Higher-Utilization Population"
          value={detail ? detail.targetPopulation.toLocaleString() : '—'}
          sub={detail
            ? `${detail.targetPopulationPercent}% of county · ${targetAgeBands.join(', ')}`
            : `— · ${targetAgeBands.join(', ')}`}
          highlight
        />
        <KPI label="Median Age" value={`${d.medianAge}`} sub={`${countyLabel} median · Census ACS`} highlight />
        <KPI
          label="Median Household Income"
          value={incomeDisplay}
          sub={income > 0 ? `vs. US median ~$75K · Census ACS 2022 B19013_001E` : 'Suppressed or unavailable in ACS data'}
          warn={incomeWarn}
        />
        {adultPop && adultPop > 0 && (
          <KPI
            label="Adult Population (18+)"
            value={adultPop.toLocaleString()}
            sub="Denominator for CDC PLACES prevalence rates"
          />
        )}
        {detail?.components.growth.available && growthPct != null && (
          <KPI
            label="Population Growth"
            value={`${growthPct >= 0 ? '+' : ''}${growthPct.toFixed(1)}%/yr`}
            sub={growthTrace ? `3-yr CAGR: ${growthTrace.pop2019?.toLocaleString()} → ${growthTrace.pop2022.toLocaleString()} (2019–2022 ACS)` : '3-yr annualized (2019–2022 ACS)'}
          />
        )}
      </div>

      {/* Age distribution */}
      <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-6">
        <div className="flex items-center justify-between mb-1">
          <h3 className="text-slate-200 font-semibold">Age Distribution</h3>
          <span className="text-xs text-slate-500 bg-[#2c3047] px-2 py-0.5 rounded-full">{countyLabel} · Census ACS 5-Year 2022</span>
        </div>
        <p className="text-slate-500 text-sm mb-5">
          Highlighted bands are higher-utilization age groups for {data.specialty} — {detail?.targetPopulationExplanation ?? 'peak demand ages'}.
          All adults are potential patients; highlighted bands have higher utilization rates.
        </p>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={d.ageDistribution} barSize={36}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#2c3047" />
            <XAxis dataKey="group" tick={{ fill: '#8892a4', fontSize: 12 }} />
            <YAxis tickFormatter={v => `${(v / 1000).toFixed(0)}K`} tick={{ fill: '#8892a4', fontSize: 12 }} />
            <Tooltip
              contentStyle={{ background: '#1a1d26', border: '1px solid #2c3047', borderRadius: 8 }}
              formatter={(v: number) => [v.toLocaleString(), 'Residents']}
              labelStyle={{ color: '#e2e8f0' }} itemStyle={{ color: '#00b4d8' }}
            />
            <Bar dataKey="count" radius={[4, 4, 0, 0]}>
              {d.ageDistribution.map((entry) => (
                <Cell
                  key={entry.group}
                  fill={targetAgeBands.includes(entry.group)
                    ? (AGE_COLORS[entry.group] ?? '#00b4d8')
                    : '#334155'}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
        <div className="flex items-center gap-4 mt-3 text-xs flex-wrap">
          <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-[#00b4d8]" /> Higher-utilization age groups</span>
          <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-[#334155]" /> Other age groups (all are potential patients)</span>
        </div>
      </div>

      {/* Condition prevalence — uses cdcStatus as the single gate */}
      <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-6">
        <div className="flex items-center justify-between mb-1">
          <h3 className="text-slate-200 font-semibold">Condition Prevalence</h3>
          {/* Badge derived from cdcStatus — single source of truth */}
          <span className="text-xs text-slate-500 bg-[#2c3047] px-2 py-0.5 rounded-full">
            {cdcStatus
              ? cdcStatus.available
                ? cdcStatus.geographyLevel === 'city'
                  ? `CDC PLACES — City (${siteCity})`
                  : `CDC PLACES — County (${countyName})`
                : 'CDC PLACES — No local data'
              : d.diseasePrevalence.length > 0
              ? 'CDC PLACES — Data available'
              : 'CDC PLACES — No data'}
          </span>
        </div>
        <p className="text-slate-500 text-sm mb-5">
          {cdcAvailable
            ? <>Primary {data.specialty} health indicators in {countyLabel} from CDC PLACES 2025 data. Patient counts use CDC&apos;s own adult population (18+) as the denominator. Vertical line = US national average.</>
            : <>No local CDC PLACES data found for this geography. Patient count estimates require local prevalence data and are not shown.</>
          }
        </p>
        {displayConditions.length > 0 ? (
          <div className="space-y-5">
            {displayConditions.map(p => (
              <ConditionRow
                key={p.condition}
                condition={p.condition}
                rate={p.rate}
                count={p.count}
                denominatorPopulation={p.denominatorPopulation ?? adultPop}
                benchmark={p.measureId ? (CDC_NATIONAL[p.measureId] ?? null) : null}
                measureId={p.measureId}
                isLocalData={cdcAvailable}
              />
            ))}
            {/* Denominator transparency note — only shown when CDC and Census adult pop differ >2% */}
            {denominatorMismatch && cdcDenominator && (
              <div className="mt-2 text-slate-600 text-xs border-t border-[#2c3047] pt-3">
                Note: CDC PLACES reports {cdcDenominator.toLocaleString()} adults 18+ for {countyLabel}.
                Census ACS reports {adultPop?.toLocaleString()}.
                Both are correct for their respective data vintages; the difference reflects survey timing.
                Patient count estimates above use the CDC-sourced population for consistency with CDC prevalence rates.
              </div>
            )}
          </div>
        ) : d.diseasePrevalence.length > 0 ? (
          <div className="text-slate-500 text-sm italic">
            No scored {data.specialty} indicators (primary or secondary) matched in CDC PLACES data for this location.
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-10 text-center border border-dashed border-[#2c3047] rounded-lg">
            <div className="text-slate-400 text-sm font-medium">No CDC PLACES data for this location</div>
            <div className="text-slate-600 text-xs mt-1 max-w-sm">
              CDC PLACES covers most US counties but some smaller jurisdictions may not be available.
              Market demand score is calculated from Census demographics alone when CDC data is absent.
            </div>
            {fips5 && <div className="text-slate-700 text-xs mt-1">County FIPS queried: {fips5}</div>}
          </div>
        )}
      </div>

      {/* Demand drivers */}
      {detail && (detail.positiveDrivers.length > 0 || detail.negativeDrivers.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {detail.positiveDrivers.length > 0 && (
            <div className="bg-emerald-900/10 border border-emerald-500/20 rounded-xl p-5">
              <h4 className="text-emerald-400 font-semibold text-sm mb-3">Positive Demand Drivers</h4>
              <ul className="space-y-2">
                {detail.positiveDrivers.map((driver, i) => (
                  <li key={i} className="flex items-start gap-2 text-slate-300 text-sm">
                    <span className="text-emerald-400 mt-0.5">+</span>{driver}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {detail.negativeDrivers.length > 0 && (
            <div className="bg-red-900/10 border border-red-500/20 rounded-xl p-5">
              <h4 className="text-red-400 font-semibold text-sm mb-3">Demand Headwinds</h4>
              <ul className="space-y-2">
                {detail.negativeDrivers.map((driver, i) => (
                  <li key={i} className="flex items-start gap-2 text-slate-300 text-sm">
                    <span className="text-red-400 mt-0.5">–</span>{driver}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Score breakdown */}
      {detail && (
        <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-6">
          <h3 className="text-slate-200 font-semibold mb-1">Score Breakdown</h3>
          <p className="text-slate-500 text-xs mb-4">
            Effective weights are renormalized when data sources are unavailable — available components always sum to 100%.
            Planned weights in parentheses.
          </p>
          <div className="space-y-3">
            {(Object.entries(detail.components) as [string, typeof detail.components.population][]).map(([key, comp]) => {
              const labelMap: Record<string, string> = {
                population:      'Primary Demand Population',
                ageFit:          'Age Fit (higher-utilization %)',
                conditionBurden: 'Condition Burden (CDC PLACES)',
                growth:          'Population Growth',
              }
              const planned   = Math.round(comp.plannedWeight * 100)
              const effective = Math.round(comp.weight * 100)
              return (
                <div key={key} className="flex items-center gap-4">
                  <div className="w-44 text-slate-400 text-xs shrink-0">{labelMap[key] ?? key}</div>
                  {comp.available ? (
                    <>
                      <div className="flex-1 h-2 bg-[#2c3047] rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{ width: `${comp.score * 10}%`, background: scoreColor(comp.score) }}
                        />
                      </div>
                      <div className="w-10 text-right text-slate-300 text-xs font-medium">{comp.score.toFixed(1)}</div>
                      <div className="w-20 text-right text-slate-500 text-xs">
                        ×{effective}%
                        {effective !== planned && (
                          <span className="text-slate-700 ml-0.5">({planned}%)</span>
                        )}
                      </div>
                      <div className="w-12 text-right text-[#00b4d8] text-xs font-medium">={comp.contribution.toFixed(2)}</div>
                    </>
                  ) : (
                    <>
                      <div className="flex-1 h-2 bg-[#2c3047] rounded-full" />
                      <div className="text-slate-600 text-xs italic col-span-3">
                        Not available — {planned}% weight redistributed
                      </div>
                    </>
                  )}
                </div>
              )
            })}
          </div>
          <div className="mt-4 pt-4 border-t border-[#2c3047] flex items-center justify-between">
            <span className="text-slate-400 text-sm">Final Score</span>
            <span className="text-slate-200 font-bold">{detail.score.toFixed(1)} / 10</span>
          </div>
        </div>
      )}

      {/* Data sources — uses confidence from single cdcStatus source */}
      {confidence && (
        <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-5">
          <h3 className="text-slate-400 text-xs font-medium uppercase tracking-wider mb-3">Data Sources &amp; Confidence</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div>
              <div className="text-emerald-400 font-medium mb-1">Available</div>
              {confidence.availableSources.length > 0
                ? confidence.availableSources.map(s => <div key={s} className="text-slate-400">✓ {s}</div>)
                : <div className="text-slate-600 italic">None confirmed</div>}
            </div>
            {confidence.missingSources.length > 0 && (
              <div>
                <div className="text-red-400 font-medium mb-1">Missing / Unavailable</div>
                {confidence.missingSources.map(s => <div key={s} className="text-slate-500">✗ {s}</div>)}
              </div>
            )}
            {confidence.fallbackSources.length > 0 && (
              <div>
                <div className="text-amber-400 font-medium mb-1">Fallback Used</div>
                {confidence.fallbackSources.map(s => <div key={s} className="text-slate-400">↩ {s}</div>)}
              </div>
            )}
          </div>
          {confidence.notes.length > 0 && (
            <div className="mt-3 text-slate-500 text-xs border-t border-[#2c3047] pt-3">
              {confidence.notes.map((n, i) => <div key={i}>{n}</div>)}
            </div>
          )}
          <div className="mt-3 text-slate-600 text-xs border-t border-[#2c3047] pt-3 space-y-0.5">
            <div>Analysis geography: {countyLabel}{fips5 ? ` (FIPS ${fips5})` : ''}</div>
            {siteLine && <div>Site location: {siteLine.replace('Site: ', '')}</div>}
            <div>Census ACS 5-Year 2022 · CDC PLACES 2023/2025 · {cdcStatus?.dataset && cdcStatus.dataset !== 'none' ? `Dataset: ${cdcStatus.dataset}` : 'CDC data not available'}</div>
          </div>
        </div>
      )}
    </div>
  )
}
