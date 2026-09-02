'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'

const SPECIALTIES = [
  'Orthopedic Surgery', 'Primary Care / Family Medicine', 'Internal Medicine',
  'Cardiology', 'Oncology', 'Neurology', 'Gastroenterology',
  'Dermatology', 'Ophthalmology', 'Physical Therapy / Rehab',
  'Behavioral Health / Psychiatry', 'Urgent Care', 'Surgery Center (ASC)',
  'Other',
]

const US_STATES = [
  'AL','AK','AZ','AR','CA','CO','CT','DE','FL','GA','HI','ID','IL','IN','IA',
  'KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ',
  'NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT',
  'VA','WA','WV','WI','WY','DC',
]

export default function EvaluatePage() {
  const router = useRouter()
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [form, setForm] = useState({
    siteName: '', address: '', city: '', state: 'GA', zip: '',
    specialty: 'Primary Care / Family Medicine', squareFeet: 3000,
    leaseOrBuy: 'lease', tradeAreaMiles: 10, notes: '',
    // Revenue
    numDoctors: 3,
    patientsPerDoctorPerDay: 25,
    operatingDaysPerMonth: 22,
    avgConsultationFee: 150,
    procedureRevenueMonthly: 8000,
    pharmacyRevenueMonthly: 0,
    noShowRatePct: 10,
    insurancePatientPct: 70,
    // Staff costs (monthly)
    doctorSalariesMonthly: 45000,
    nursingStaffMonthly: 12000,
    adminStaffMonthly: 8000,
    // Operating expenses (monthly)
    monthlyRent: 8000,
    utilitiesMonthly: 1200,
    softwareMonthly: 800,
    marketingMonthly: 1500,
    medicalSuppliesMonthly: 3000,
    otherOperatingMonthly: 2000,
    // One-time
    buildOutCost: 120000,
    equipmentCost: 80000,
    // Growth
    patientGrowthRatePct: 8,
    feeIncreaseRatePct: 3,
  })

  function set(field: string, value: string | number) {
    setForm(p => ({ ...p, [field]: value }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const res = await fetch('/api/evaluations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const data = await res.json()
      if (!res.ok) { setError(data.error || 'Evaluation failed'); return }
      router.push(`/results/${data.evaluation.id}`)
    } catch {
      setError('Network error — please try again')
    } finally {
      setSubmitting(false)
    }
  }

  const labelClass = 'block text-sm text-slate-400 mb-1.5'
  const inputClass = 'w-full bg-[#16191f] border border-[#2c3047] rounded-lg px-3 py-2.5 text-slate-200 placeholder-slate-600 focus:outline-none focus:border-[#00b4d8] transition-colors'
  const selectClass = `${inputClass} cursor-pointer`

  return (
    <div className="max-w-3xl mx-auto px-6 py-10">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-slate-200">New Site Evaluation</h1>
        <p className="text-slate-400 mt-1">Enter the proposed site details. Analysis takes ~5 seconds.</p>
      </div>

      {error && <div className="bg-red-900/20 border border-red-500/30 text-red-400 rounded-lg px-4 py-3 text-sm mb-6">{error}</div>}

      <form onSubmit={handleSubmit} className="space-y-8">
        {/* Site Info */}
        <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-6 space-y-5">
          <h2 className="font-semibold text-slate-200 text-sm uppercase tracking-wider">Site Information</h2>
          <div>
            <label className={labelClass}>Site / Practice Name *</label>
            <input required value={form.siteName} onChange={e => set('siteName', e.target.value)}
              className={inputClass} placeholder="Austin Orthopedic & Sports Medicine" />
          </div>
          <div>
            <label className={labelClass}>Street Address *</label>
            <input required value={form.address} onChange={e => set('address', e.target.value)}
              className={inputClass} placeholder="123 Medical Pkwy" />
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div className="col-span-1">
              <label className={labelClass}>City *</label>
              <input required value={form.city} onChange={e => set('city', e.target.value)}
                className={inputClass} placeholder="Austin" />
            </div>
            <div>
              <label className={labelClass}>State</label>
              <select value={form.state} onChange={e => set('state', e.target.value)} className={selectClass}>
                {US_STATES.map(s => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className={labelClass}>ZIP</label>
              <input value={form.zip} onChange={e => set('zip', e.target.value)}
                className={inputClass} placeholder="78701" />
            </div>
          </div>
        </div>

        {/* Practice Info */}
        <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-6 space-y-5">
          <h2 className="font-semibold text-slate-200 text-sm uppercase tracking-wider">Practice Details</h2>
          <div>
            <label className={labelClass}>Specialty *</label>
            <select required value={form.specialty} onChange={e => set('specialty', e.target.value)} className={selectClass}>
              {SPECIALTIES.map(s => <option key={s}>{s}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Square Footage</label>
              <input type="number" min={500} max={100000} value={form.squareFeet} onChange={e => set('squareFeet', parseInt(e.target.value))}
                className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Lease or Buy</label>
              <select value={form.leaseOrBuy} onChange={e => set('leaseOrBuy', e.target.value)} className={selectClass}>
                <option value="lease">Lease</option>
                <option value="buy">Buy / Own</option>
              </select>
            </div>
          </div>
          <div>
            <label className={labelClass}>Trade Area Radius (miles)</label>
            <select value={form.tradeAreaMiles} onChange={e => set('tradeAreaMiles', parseInt(e.target.value))} className={selectClass}>
              {[3, 5, 7, 10, 15, 20].map(m => <option key={m} value={m}>{m} miles</option>)}
            </select>
          </div>
        </div>

        {/* Revenue */}
        <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-6 space-y-5">
          <div>
            <h2 className="font-semibold text-slate-200 text-sm uppercase tracking-wider">Revenue</h2>
            <p className="text-slate-500 text-xs mt-1">How money comes in — drives NPV, IRR and payback period.</p>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Number of Doctors</label>
              <input type="number" min={1} value={form.numDoctors} onChange={e => set('numDoctors', +e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Patients per Doctor per Day</label>
              <input type="number" min={1} value={form.patientsPerDoctorPerDay} onChange={e => set('patientsPerDoctorPerDay', +e.target.value)} className={inputClass} />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className={labelClass}>Operating Days / Month</label>
              <input type="number" min={1} max={31} value={form.operatingDaysPerMonth} onChange={e => set('operatingDaysPerMonth', +e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Avg Consultation Fee ($)</label>
              <input type="number" min={0} value={form.avgConsultationFee} onChange={e => set('avgConsultationFee', +e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>No-Show Rate (%)</label>
              <input type="number" min={0} max={50} value={form.noShowRatePct} onChange={e => set('noShowRatePct', +e.target.value)} className={inputClass} />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className={labelClass}>Procedure Revenue / Month ($)</label>
              <input type="number" min={0} value={form.procedureRevenueMonthly} onChange={e => set('procedureRevenueMonthly', +e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Pharmacy Revenue / Month ($)</label>
              <input type="number" min={0} value={form.pharmacyRevenueMonthly} onChange={e => set('pharmacyRevenueMonthly', +e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Insurance Patients (%)</label>
              <input type="number" min={0} max={100} value={form.insurancePatientPct} onChange={e => set('insurancePatientPct', +e.target.value)} className={inputClass} />
            </div>
          </div>
        </div>

        {/* Staff Costs */}
        <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-6 space-y-5">
          <h2 className="font-semibold text-slate-200 text-sm uppercase tracking-wider">Staff Costs <span className="text-slate-500 font-normal normal-case">(monthly)</span></h2>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className={labelClass}>Doctor Salaries / Month ($)</label>
              <input type="number" min={0} value={form.doctorSalariesMonthly} onChange={e => set('doctorSalariesMonthly', +e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Nursing Staff / Month ($)</label>
              <input type="number" min={0} value={form.nursingStaffMonthly} onChange={e => set('nursingStaffMonthly', +e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Admin Staff / Month ($)</label>
              <input type="number" min={0} value={form.adminStaffMonthly} onChange={e => set('adminStaffMonthly', +e.target.value)} className={inputClass} />
            </div>
          </div>
        </div>

        {/* Operating Expenses */}
        <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-6 space-y-5">
          <h2 className="font-semibold text-slate-200 text-sm uppercase tracking-wider">Operating Expenses <span className="text-slate-500 font-normal normal-case">(monthly)</span></h2>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className={labelClass}>Rent ($)</label>
              <input type="number" min={0} value={form.monthlyRent} onChange={e => set('monthlyRent', +e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Utilities ($)</label>
              <input type="number" min={0} value={form.utilitiesMonthly} onChange={e => set('utilitiesMonthly', +e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Medical Supplies ($)</label>
              <input type="number" min={0} value={form.medicalSuppliesMonthly} onChange={e => set('medicalSuppliesMonthly', +e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Software / EMR ($)</label>
              <input type="number" min={0} value={form.softwareMonthly} onChange={e => set('softwareMonthly', +e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Marketing ($)</label>
              <input type="number" min={0} value={form.marketingMonthly} onChange={e => set('marketingMonthly', +e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Other Operating ($)</label>
              <input type="number" min={0} value={form.otherOperatingMonthly} onChange={e => set('otherOperatingMonthly', +e.target.value)} className={inputClass} />
            </div>
          </div>
        </div>

        {/* One-time + Growth */}
        <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-6 space-y-5">
          <h2 className="font-semibold text-slate-200 text-sm uppercase tracking-wider">Start-Up Costs & Growth</h2>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Build-Out / TI Cost ($)</label>
              <input type="number" min={0} value={form.buildOutCost} onChange={e => set('buildOutCost', +e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Equipment Cost ($)</label>
              <input type="number" min={0} value={form.equipmentCost} onChange={e => set('equipmentCost', +e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Annual Patient Growth (%)</label>
              <input type="number" min={0} max={50} value={form.patientGrowthRatePct} onChange={e => set('patientGrowthRatePct', +e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Annual Fee Increase (%)</label>
              <input type="number" min={0} max={20} value={form.feeIncreaseRatePct} onChange={e => set('feeIncreaseRatePct', +e.target.value)} className={inputClass} />
            </div>
          </div>
        </div>

        {/* Notes */}
        <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-6">
          <h2 className="font-semibold text-slate-200 text-sm uppercase tracking-wider mb-5">Additional Context</h2>
          <label className={labelClass}>Notes (optional)</label>
          <textarea rows={3} value={form.notes} onChange={e => set('notes', e.target.value)}
            className={`${inputClass} resize-none`}
            placeholder="Any context about the site, competitive dynamics, or strategic goals..." />
        </div>

        <div className="flex items-center justify-between">
          <p className="text-slate-500 text-sm">Analysis uses U.S. Census ACS, NPPES, and CMS data (demo mode: mock data)</p>
          <button type="submit" disabled={submitting}
            className="bg-[#00b4d8] hover:bg-[#009ab9] disabled:opacity-50 text-white font-medium px-8 py-3 rounded-lg transition-colors">
            {submitting ? 'Analyzing site…' : 'Run Evaluation →'}
          </button>
        </div>
      </form>
    </div>
  )
}
