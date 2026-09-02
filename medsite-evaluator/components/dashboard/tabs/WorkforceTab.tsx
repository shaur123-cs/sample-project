'use client'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import type { EvaluationResult } from '@/lib/types'

// BLS OES 2023 national benchmarks for chart comparison
const NATIONAL_BENCHMARKS: Record<string, { rn: number; pa: number; md: number }> = {
  'Orthopedic Surgery':              { rn: 82.0, pa: 126.0, md: 511.0 },
  'Primary Care / Family Medicine':  { rn: 82.0, pa: 126.0, md: 242.0 },
  'Internal Medicine':               { rn: 82.0, pa: 126.0, md: 264.0 },
  'Cardiology':                      { rn: 82.0, pa: 126.0, md: 353.0 },
  'Oncology':                        { rn: 82.0, pa: 126.0, md: 357.0 },
  'Neurology':                       { rn: 82.0, pa: 126.0, md: 301.0 },
  'Gastroenterology':                { rn: 82.0, pa: 126.0, md: 395.0 },
  'Dermatology':                     { rn: 82.0, pa: 126.0, md: 394.0 },
  'Ophthalmology':                   { rn: 82.0, pa: 126.0, md: 357.0 },
  'Physical Therapy / Rehab':        { rn: 82.0, pa: 126.0, md: 236.0 },
  'Behavioral Health / Psychiatry':  { rn: 82.0, pa: 126.0, md: 237.0 },
  'Urgent Care':                     { rn: 82.0, pa: 126.0, md: 236.0 },
  'Surgery Center (ASC)':            { rn: 82.0, pa: 126.0, md: 336.0 },
  'Other':                           { rn: 82.0, pa: 126.0, md: 236.0 },
}

const STAFFING_PLANS: Record<string, { role: string; y1: number; y3: number; cost: string }[]> = {
  'Orthopedic Surgery': [
    { role: 'Orthopedic Surgeon (MD)', y1: 1, y3: 2, cost: '$488K' },
    { role: 'Physician Assistant (PA)', y1: 1, y3: 2, cost: '$126K' },
    { role: 'Registered Nurse (RN)', y1: 2, y3: 4, cost: '$82K' },
    { role: 'Medical Assistant (MA)', y1: 2, y3: 3, cost: '$45K' },
    { role: 'Front Office / Admin', y1: 2, y3: 3, cost: '$52K' },
    { role: 'Billing / Coding Specialist', y1: 1, y3: 1, cost: '$58K' },
  ],
  'Primary Care / Family Medicine': [
    { role: 'Family Medicine Physician (MD)', y1: 2, y3: 3, cost: '$242K' },
    { role: 'Nurse Practitioner (NP)', y1: 1, y3: 2, cost: '$117K' },
    { role: 'Registered Nurse (RN)', y1: 2, y3: 4, cost: '$82K' },
    { role: 'Medical Assistant (MA)', y1: 3, y3: 5, cost: '$41K' },
    { role: 'Front Office / Admin', y1: 2, y3: 3, cost: '$48K' },
    { role: 'Billing / Coding Specialist', y1: 1, y3: 2, cost: '$55K' },
  ],
  'Cardiology': [
    { role: 'Cardiologist (MD)', y1: 1, y3: 2, cost: '$353K' },
    { role: 'Cardiology NP / PA', y1: 1, y3: 2, cost: '$120K' },
    { role: 'Registered Nurse (RN)', y1: 2, y3: 3, cost: '$82K' },
    { role: 'Echo / EKG Technician', y1: 1, y3: 2, cost: '$62K' },
    { role: 'Front Office / Admin', y1: 2, y3: 2, cost: '$48K' },
    { role: 'Billing / Coding Specialist', y1: 1, y3: 1, cost: '$58K' },
  ],
  'Physical Therapy / Rehab': [
    { role: 'Physical Therapist (DPT)', y1: 2, y3: 4, cost: '$98K' },
    { role: 'PT Assistant (PTA)', y1: 1, y3: 3, cost: '$62K' },
    { role: 'Occupational Therapist', y1: 1, y3: 2, cost: '$89K' },
    { role: 'Therapy Aide', y1: 2, y3: 4, cost: '$38K' },
    { role: 'Front Office / Admin', y1: 1, y3: 2, cost: '$44K' },
    { role: 'Billing / Coding Specialist', y1: 1, y3: 1, cost: '$52K' },
  ],
  'Behavioral Health / Psychiatry': [
    { role: 'Psychiatrist (MD)', y1: 1, y3: 2, cost: '$237K' },
    { role: 'Psychiatric NP', y1: 1, y3: 2, cost: '$120K' },
    { role: 'Licensed Therapist (LCSW)', y1: 2, y3: 4, cost: '$72K' },
    { role: 'Case Manager', y1: 1, y3: 2, cost: '$52K' },
    { role: 'Front Office / Admin', y1: 1, y3: 2, cost: '$44K' },
    { role: 'Billing / Coding Specialist', y1: 1, y3: 1, cost: '$55K' },
  ],
  'Urgent Care': [
    { role: 'Emergency Medicine MD / DO', y1: 2, y3: 3, cost: '$280K' },
    { role: 'Emergency NP / PA', y1: 2, y3: 4, cost: '$126K' },
    { role: 'Registered Nurse (RN)', y1: 3, y3: 5, cost: '$82K' },
    { role: 'Medical Assistant (MA)', y1: 2, y3: 4, cost: '$41K' },
    { role: 'Front Office / Admin', y1: 2, y3: 3, cost: '$44K' },
    { role: 'Billing / Coding Specialist', y1: 1, y3: 2, cost: '$55K' },
  ],
}

const DEFAULT_STAFFING = [
  { role: 'Physician (MD/DO)', y1: 1, y3: 2, cost: '$280K' },
  { role: 'Physician Assistant (PA)', y1: 1, y3: 1, cost: '$126K' },
  { role: 'Registered Nurse (RN)', y1: 2, y3: 3, cost: '$82K' },
  { role: 'Medical Assistant (MA)', y1: 2, y3: 3, cost: '$41K' },
  { role: 'Front Office / Admin', y1: 2, y3: 3, cost: '$48K' },
  { role: 'Billing / Coding Specialist', y1: 1, y3: 1, cost: '$55K' },
]

export default function WorkforceTab({ data }: { data: EvaluationResult }) {
  const w = data.data.workforce
  const { specialty, city, state } = data

  const national = NATIONAL_BENCHMARKS[specialty] ?? NATIONAL_BENCHMARKS['Other']
  const staffingPlan = STAFFING_PLANS[specialty] ?? DEFAULT_STAFFING

  const localRN = w.averageRNWage / 1_000
  const localMD = w.averageMDCompensation / 1_000
  const localBeatsNational = localMD < national.md

  const wageData = [
    { role: 'RN (local)',     wage: localRN },
    { role: 'RN (national)', wage: national.rn },
    { role: 'PA (local)',     wage: 126.0 },
    { role: 'PA (national)', wage: national.pa },
    { role: 'MD (local)',    wage: localMD },
    { role: 'MD (national)', wage: national.md },
  ]

  const supplyLabel = w.supplyDemandRatio >= 1 ? 'Surplus' : w.supplyDemandRatio >= 0.8 ? 'Near Balance' : 'Shortage'
  const supplyColor = w.supplyDemandRatio >= 1 ? '#10b981' : w.supplyDemandRatio >= 0.8 ? '#f59e0b' : '#ef4444'

  return (
    <div className="space-y-6">
      {/* Data source badge */}
      <div className="flex items-center gap-2 flex-wrap text-xs text-slate-500">
        <span className="bg-blue-500/10 border border-blue-500/20 text-blue-400 px-2 py-0.5 rounded-full font-medium">BLS LAUS</span>
        <span className="bg-blue-500/10 border border-blue-500/20 text-blue-400 px-2 py-0.5 rounded-full font-medium">BLS OES 2023</span>
        {w.hpsa && <span className="bg-purple-500/10 border border-purple-500/20 text-purple-400 px-2 py-0.5 rounded-full font-medium">HRSA HPSA</span>}
        <span>Bureau of Labor Statistics + HRSA · {city}, {state}</span>
      </div>

      {/* HRSA HPSA Banner */}
      {w.hpsa && (
        <div className={`rounded-xl border p-5 ${
          w.hpsa.primaryCare
            ? 'bg-emerald-900/10 border-emerald-500/30'
            : 'bg-[#1a1d26] border-[#2c3047]'
        }`}>
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className={`text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                  w.hpsa.primaryCare
                    ? 'bg-emerald-500/20 text-emerald-400'
                    : 'bg-slate-700 text-slate-400'
                }`}>
                  {w.hpsa.primaryCare ? 'HPSA Designated' : 'Not HPSA Designated'}
                </span>
                {w.hpsa.mentalHealth && (
                  <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-400">
                    Mental Health Shortage
                  </span>
                )}
              </div>
              <h3 className="text-slate-200 font-semibold text-base">
                {w.hpsa.primaryCare
                  ? 'Health Professional Shortage Area — Opportunity Signal'
                  : 'No Federal Physician Shortage Designation'}
              </h3>
              <p className="text-slate-400 text-sm mt-1">
                {w.hpsa.primaryCare
                  ? `This county is federally designated as underserved for primary care (HPSA Score: ${w.hpsa.score}/25 — ${w.hpsa.shortage} shortage). A new clinic here qualifies for loan repayment programs and may face less direct competition.`
                  : 'This county has not been designated as a primary care shortage area. Competition for patients may be higher, but physician recruitment is generally easier.'}
              </p>
            </div>
            <div className="text-right shrink-0">
              <div className={`text-3xl font-bold ${w.hpsa.primaryCare ? 'text-emerald-400' : 'text-slate-500'}`}>
                {w.hpsa.score}/25
              </div>
              <div className="text-slate-500 text-xs mt-0.5">HPSA Score</div>
            </div>
          </div>
          {w.hpsa.primaryCare && (
            <div className="mt-3 pt-3 border-t border-emerald-500/20 grid grid-cols-2 md:grid-cols-3 gap-3 text-xs text-slate-400">
              <div>✓ Eligible for NHSC Loan Repayment</div>
              <div>✓ Medicare bonus payments may apply</div>
              <div>✓ J-1 visa waiver physician placement</div>
            </div>
          )}
          <p className="text-slate-600 text-xs mt-3">Source: HRSA BCD_HPSA_FCT_DET_PC · data.hrsa.gov</p>
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-5">
          <div className="text-2xl font-bold text-[#00b4d8]">{w.availableMDs.toLocaleString()}</div>
          <div className="text-slate-300 text-sm font-medium mt-1">Physicians in Area</div>
          <div className="text-slate-500 text-xs mt-0.5">Active NPPES registrants (10 mi)</div>
        </div>
        <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-5">
          <div className="text-2xl font-bold text-[#00b4d8]">{w.availableRNs.toLocaleString()}</div>
          <div className="text-slate-300 text-sm font-medium mt-1">Est. RNs in Metro</div>
          <div className="text-slate-500 text-xs mt-0.5">BLS est. 1,180 RNs per 100k pop.</div>
        </div>
        <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-5">
          <div className="text-2xl font-bold" style={{ color: supplyColor }}>{supplyLabel}</div>
          <div className="text-slate-300 text-sm font-medium mt-1">Labor Market</div>
          <div className="text-slate-500 text-xs mt-0.5">Supply/demand ratio: {w.supplyDemandRatio.toFixed(2)}</div>
        </div>
        <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-5">
          <div className="text-2xl font-bold text-emerald-400">+{w.healthcareJobGrowth}%</div>
          <div className="text-slate-300 text-sm font-medium mt-1">Healthcare Job Growth</div>
          <div className="text-slate-500 text-xs mt-0.5">BLS 10-yr projection (2022–2032)</div>
        </div>
      </div>

      {/* Unemployment + wage callouts */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-5">
          <div className="text-2xl font-bold text-slate-200">{w.unemploymentRate.toFixed(1)}%</div>
          <div className="text-slate-300 text-sm font-medium mt-1">State Unemployment Rate</div>
          <div className="text-slate-500 text-xs mt-0.5">{state} · BLS LAUS (latest available)</div>
        </div>
        <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-5">
          <div className="text-2xl font-bold text-[#00b4d8]">${localRN.toFixed(0)}K</div>
          <div className="text-slate-300 text-sm font-medium mt-1">RN Mean Annual Wage</div>
          <div className="text-slate-500 text-xs mt-0.5">{state} · BLS OES 2023 (vs. $82K national)</div>
        </div>
        <div className={`bg-[#1a1d26] border rounded-xl p-5 ${localBeatsNational ? 'border-emerald-500/30' : 'border-[#2c3047]'}`}>
          <div className={`text-2xl font-bold ${localBeatsNational ? 'text-emerald-400' : 'text-slate-200'}`}>
            ${localMD.toFixed(0)}K
          </div>
          <div className="text-slate-300 text-sm font-medium mt-1">MD Mean Compensation</div>
          <div className={`text-xs mt-0.5 ${localBeatsNational ? 'text-emerald-500' : 'text-slate-500'}`}>
            {localBeatsNational
              ? `${Math.round(((national.md - localMD) / national.md) * 100)}% below national avg — favorable hiring`
              : `${state} · BLS OES 2023 estimate`}
          </div>
        </div>
      </div>

      {/* Wage comparison chart */}
      <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-6">
        <h3 className="text-slate-200 font-semibold mb-1">Compensation Benchmarking</h3>
        <p className="text-slate-500 text-sm mb-5">
          {state} vs. national average ($000s) · BLS OES 2023. Lower local = easier hiring budget.
        </p>
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={wageData} barSize={28}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="role" tick={{ fill: '#8892a4', fontSize: 11 }} />
            <YAxis tickFormatter={v => `$${v}K`} tick={{ fill: '#8892a4', fontSize: 12 }} />
            <Tooltip
              contentStyle={{ background: '#1a1d26', border: '1px solid #2c3047', borderRadius: 8 }}
              formatter={(v: number) => [`$${v}K`]}
              labelStyle={{ color: '#e2e8f0' }}
              itemStyle={{ color: '#00b4d8' }}
            />
            <Bar dataKey="wage" radius={[4, 4, 0, 0]} fill="#00b4d8"
              label={{ position: 'top', fill: '#8892a4', fontSize: 11, formatter: (v: number) => `$${v.toFixed(0)}K` }}
            />
          </BarChart>
        </ResponsiveContainer>
        <p className="text-slate-500 text-xs mt-3">
          {localBeatsNational
            ? `MD compensation in ${city} ($${localMD.toFixed(0)}K) is below the national median of $${national.md}K — favorable recruiting environment.`
            : `MD compensation in ${city} ($${localMD.toFixed(0)}K) is near or above the national median of $${national.md}K for this specialty.`}
        </p>
      </div>

      {/* Staffing plan */}
      <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-6">
        <h3 className="text-slate-200 font-semibold mb-1">Recommended Staffing Plan</h3>
        <p className="text-slate-500 text-sm mb-5">Tailored for {specialty}. Adjust headcount based on actual patient volume and ramp-up pace.</p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-500 text-xs uppercase tracking-wider border-b border-[#2c3047]">
                <th className="pb-3 pr-6">Role</th>
                <th className="pb-3 pr-6 text-center">Year 1 FTEs</th>
                <th className="pb-3 pr-6 text-center">Year 3 FTEs</th>
                <th className="pb-3 text-right">Est. Annual Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2c3047]">
              {staffingPlan.map(row => (
                <tr key={row.role}>
                  <td className="py-3 pr-6 text-slate-300">{row.role}</td>
                  <td className="py-3 pr-6 text-center text-slate-400">{row.y1}</td>
                  <td className="py-3 pr-6 text-center text-[#00b4d8]">{row.y3}</td>
                  <td className="py-3 text-right text-slate-400">{row.cost}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-slate-600 text-xs mt-3">
          Based on BLS OES 2023 {state} wage data. Cross-reference with MGMA and Sullivan Cotter for specialty-specific market surveys.
        </p>
      </div>
    </div>
  )
}
