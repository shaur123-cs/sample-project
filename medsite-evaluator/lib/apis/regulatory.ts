// Static state regulatory data — CON status, licensing complexity
// Based on state health department public records as of 2024

import type { RegulatoryData } from '../types'

const STATE_FULL_NAMES: Record<string, string> = {
  AL:'Alabama', AK:'Alaska', AZ:'Arizona', AR:'Arkansas', CA:'California',
  CO:'Colorado', CT:'Connecticut', DE:'Delaware', FL:'Florida', GA:'Georgia',
  HI:'Hawaii', ID:'Idaho', IL:'Illinois', IN:'Indiana', IA:'Iowa', KS:'Kansas',
  KY:'Kentucky', LA:'Louisiana', ME:'Maine', MD:'Maryland', MA:'Massachusetts',
  MI:'Michigan', MN:'Minnesota', MS:'Mississippi', MO:'Missouri', MT:'Montana',
  NE:'Nebraska', NV:'Nevada', NH:'New Hampshire', NJ:'New Jersey', NM:'New Mexico',
  NY:'New York', NC:'North Carolina', ND:'North Dakota', OH:'Ohio', OK:'Oklahoma',
  OR:'Oregon', PA:'Pennsylvania', RI:'Rhode Island', SC:'South Carolina',
  SD:'South Dakota', TN:'Tennessee', TX:'Texas', UT:'Utah', VT:'Vermont',
  VA:'Virginia', WA:'Washington', WV:'West Virginia', WI:'Wisconsin', WY:'Wyoming',
  DC:'District of Columbia',
}

// States with Certificate of Need (CON) requirements for outpatient/ambulatory facilities
const CON_STATES = new Set([
  'AL','AR','CT','DC','FL','GA','HI','IL','IN','IA','KY','ME','MD',
  'MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ','NY','NC','ND',
  'OH','OR','RI','SC','TN','VT','VA','WA','WV',
])

// States with higher regulatory complexity (stricter licensure, more inspections, etc.)
const HIGH_COMPLEXITY_STATES = new Set([
  'CA','CT','FL','GA','IL','MA','MD','NJ','NY','TN','VA','WA',
])

export function buildRegulatoryData(stateAbbr: string): RegulatoryData {
  const state = stateAbbr.toUpperCase()
  const stateName = STATE_FULL_NAMES[state] ?? state
  const hasCON = CON_STATES.has(state)
  const isHigh = HIGH_COMPLEXITY_STATES.has(state)

  let complexity: 'Low' | 'Moderate' | 'High'
  let daysToOpen: number

  if (hasCON && isHigh) {
    complexity = 'High'
    daysToOpen = 180
  } else if (hasCON) {
    complexity = 'Moderate'
    daysToOpen = 120
  } else if (isHigh) {
    complexity = 'Moderate'
    daysToOpen = 90
  } else {
    complexity = 'Low'
    daysToOpen = 60
  }

  const primaryLicenseDays = Math.round(daysToOpen * 0.67)

  return {
    state,
    certificateOfNeed: hasCON,
    licensingComplexity: complexity,
    estimatedDaysToOpen: daysToOpen,
    requirements: [
      { item: `${stateName} Healthcare Facility License`, status: 'Required', timelineDays: primaryLicenseDays },
      { item: 'DEA Registration', status: 'Required', timelineDays: 30 },
      { item: 'Medicare / Medicaid Enrollment (CMS Form 855)', status: 'Required', timelineDays: 120 },
      ...(hasCON ? [{ item: 'Certificate of Need Application', status: 'Required' as const, timelineDays: 365 }] : [
        { item: `${state} Business / Occupational License`, status: 'Required' as const, timelineDays: 14 },
      ]),
      { item: 'Liability / Malpractice Insurance', status: 'Required', timelineDays: 21 },
      { item: 'NPI Registration', status: 'Required', timelineDays: 14 },
      { item: 'CLIA Lab Certification (if applicable)', status: 'Optional', timelineDays: 60 },
    ],
  }
}
