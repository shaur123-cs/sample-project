import type { EvaluationInput, FinancialData, FinancialProjection } from './types'

const DISCOUNT_RATE = 0.10

function solveIRR(cashFlows: number[]): number {
  let lo = -0.99, hi = 10.0
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2
    const npv = cashFlows.reduce((s, cf, t) => s + cf / Math.pow(1 + mid, t), 0)
    if (Math.abs(npv) < 1) break
    npv > 0 ? (lo = mid) : (hi = mid)
  }
  return Math.round(((lo + hi) / 2) * 1000) / 10
}

export function computeFinancials(input: EvaluationInput): FinancialData {
  // ── Monthly Revenue ──────────────────────────────────────────
  const effectivePatients = input.numDoctors * input.patientsPerDoctorPerDay * input.operatingDaysPerMonth * (1 - (input.noShowRatePct ?? 10) / 100)
  const consultationRevenue = effectivePatients * input.avgConsultationFee
  const monthlyRevenue = consultationRevenue + (input.procedureRevenueMonthly ?? 0) + (input.pharmacyRevenueMonthly ?? 0)

  // ── Monthly Expenses ─────────────────────────────────────────
  const monthlyExpenses =
    (input.doctorSalariesMonthly ?? 0) +
    (input.nursingStaffMonthly ?? 0) +
    (input.adminStaffMonthly ?? 0) +
    (input.monthlyRent ?? 0) +
    (input.utilitiesMonthly ?? 0) +
    (input.softwareMonthly ?? 0) +
    (input.marketingMonthly ?? 0) +
    (input.medicalSuppliesMonthly ?? 0) +
    (input.otherOperatingMonthly ?? 0)

  const monthlyEBITDA = monthlyRevenue - monthlyExpenses
  const annualRevenue = monthlyRevenue * 12
  const annualExpenses = monthlyExpenses * 12
  const annualEBITDA = monthlyEBITDA * 12

  const initialInvestment = (input.buildOutCost ?? 0) + (input.equipmentCost ?? 0)
  const patientGrowth = (input.patientGrowthRatePct ?? 5) / 100
  const feeGrowth = (input.feeIncreaseRatePct ?? 3) / 100

  // Ramp factors: new clinics don't start at full capacity
  // Yr1=60%, Yr2=80%, Yr3+=100% (then compounds with growth rate)
  const RAMP = [0.60, 0.80, 1.00]

  // ── 10-Year Projection ───────────────────────────────────────
  const projections: FinancialProjection[] = []
  const cfForIRR: number[] = [-initialInvestment]
  let cumCashFlow = -initialInvestment  // starts negative by full initial investment
  let paybackYears = 0

  for (let yr = 1; yr <= 10; yr++) {
    const ramp = RAMP[Math.min(yr - 1, 2)]
    const growthMultiplier = yr <= 3 ? 1 : Math.pow(1 + patientGrowth, yr - 3) * Math.pow(1 + feeGrowth, yr - 3)
    const revenue  = Math.round(annualRevenue * ramp * growthMultiplier)
    // Expenses stay flat — medical supplies scale slightly with patient volume, rest are fixed
    const variableExpenseFraction = 0.15  // ~15% of expenses are volume-driven (supplies)
    const fixedExpenses = annualExpenses * (1 - variableExpenseFraction)
    const variableExpenses = annualExpenses * variableExpenseFraction * ramp * growthMultiplier
    const expenses = Math.round(fixedExpenses + variableExpenses)
    const ebitda   = revenue - expenses
    cumCashFlow += ebitda
    if (paybackYears === 0 && cumCashFlow >= 0) paybackYears = yr
    projections.push({ year: yr, revenue, expenses, ebitda, cumulativeCashFlow: Math.round(cumCashFlow) })
    cfForIRR.push(ebitda)
  }

  if (paybackYears === 0) paybackYears = 10

  const npv = Math.round(cfForIRR.reduce((s, cf, t) => s + cf / Math.pow(1 + DISCOUNT_RATE, t), 0))
  const irr = initialInvestment > 0 ? solveIRR(cfForIRR) : 0
  const operatingMargin = annualRevenue > 0 ? Math.round((annualEBITDA / annualRevenue) * 1000) / 10 : 0

  const yr3Rev = projections[2]?.revenue ?? annualRevenue
  const insurancePct = (input.insurancePatientPct ?? 60) / 100

  return {
    initialInvestment,
    annualRevenue: projections[2]?.revenue ?? annualRevenue,
    operatingMargin,
    npv,
    irr,
    paybackYears,
    breakEvenMonths: paybackYears * 12,
    projections,
    revenueByPayor: [
      { payor: 'Commercial Insurance', amount: Math.round(yr3Rev * insurancePct * 0.70) },
      { payor: 'Medicare',             amount: Math.round(yr3Rev * insurancePct * 0.30) },
      { payor: 'Self-Pay / Cash',      amount: Math.round(yr3Rev * (1 - insurancePct)) },
    ],
  }
}
