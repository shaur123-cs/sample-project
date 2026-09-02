// BLS (Bureau of Labor Statistics) API Integration
// - LAUS: Local Area Unemployment Statistics (state-level, free, no key required)
// - Wages: BLS OES 2023 state wage benchmarks (hardcoded annual averages)
// - Job growth: BLS 2022-2032 occupational projections for healthcare
// Set BLS_API_KEY env var to use v2 API for higher rate limits (free registration at bls.gov)

const STATE_FIPS: Record<string, string> = {
  AL:'01', AK:'02', AZ:'04', AR:'05', CA:'06', CO:'08', CT:'09', DE:'10',
  FL:'12', GA:'13', HI:'15', ID:'16', IL:'17', IN:'18', IA:'19', KS:'20',
  KY:'21', LA:'22', ME:'23', MD:'24', MA:'25', MI:'26', MN:'27', MS:'28',
  MO:'29', MT:'30', NE:'31', NV:'32', NH:'33', NJ:'34', NM:'35', NY:'36',
  NC:'37', ND:'38', OH:'39', OK:'40', OR:'41', PA:'42', RI:'44', SC:'45',
  SD:'46', TN:'47', TX:'48', UT:'49', VT:'50', VA:'51', WA:'53', WV:'54',
  WI:'55', WY:'56', DC:'11',
}

// BLS OES 2023 — Registered Nurses (29-1141) mean annual wage by state
const STATE_RN_WAGES: Record<string, number> = {
  CA:130_690, HI:109_490, OR:98_630, MA:97_050, AK:95_030,
  WA:94_550, NY:93_320, NV:89_130, CT:88_830, NJ:89_960,
  MD:84_490, CO:84_270, MN:83_830, AZ:81_110, IL:79_830,
  TX:77_290, PA:77_480, VA:78_380, MI:75_660, FL:74_660,
  GA:74_940, NC:73_990, OH:72_900, SC:68_970, TN:70_790,
  AL:66_430, AR:67_820, MS:64_260, MO:68_400, KY:66_820,
  LA:68_390, IN:69_500, WI:76_310, NE:72_560, IA:68_130,
  KS:67_220, OK:71_150, NM:79_060, UT:73_510, ID:73_320,
  MT:74_430, WY:72_340, SD:66_280, ND:70_190, DE:80_740,
  RI:85_550, VT:73_680, NH:78_720, ME:74_860, DC:98_370,
}

// BLS OES 2023 — All Physicians (29-1210) mean annual compensation multiplier by state
const STATE_MD_FACTOR: Record<string, number> = {
  CA:1.22, NY:1.18, MA:1.16, CT:1.14, NJ:1.12,
  WA:1.09, MD:1.07, CO:1.05, MN:1.03, IL:1.02,
  VA:1.01, PA:0.99, AZ:0.97, FL:0.97, TX:0.97,
  GA:0.95, NC:0.95, OH:0.94, MI:0.94, TN:0.92,
  SC:0.91, AL:0.90, MS:0.89,
}

// BLS 2022-2032 Employment Projections — healthcare occupations
const HEALTHCARE_JOB_GROWTH_PCT = 13.0

// National RNs per 100k population (BLS 2023 occupational employment)
const RN_PER_100K = 1_180

export interface BLSWorkforceData {
  unemploymentRate: number
  averageRNWage: number
  averageMDCompensation: number
  healthcareJobGrowth: number
  rnPer100k: number
  blsSource: string
}

export async function fetchBLSWorkforceData(state: string): Promise<BLSWorkforceData | null> {
  const st = state.toUpperCase()
  const stateFips = STATE_FIPS[st]
  if (!stateFips) return null

  // Fetch latest state unemployment rate from BLS LAUS
  let unemploymentRate = 4.1
  let blsSource = 'BLS OES 2023 (estimated)'

  try {
    const apiKey = process.env.BLS_API_KEY
    const series = `LASST${stateFips}0000000000003`
    const baseUrl = apiKey
      ? `https://api.bls.gov/publicAPI/v2/timeseries/data/${series}?latest=true&registrationkey=${apiKey}`
      : `https://api.bls.gov/publicAPI/v1/timeseries/data/${series}?latest=true`

    const res = await fetch(baseUrl, {
      headers: { 'User-Agent': 'MedSiteEvaluator/1.0' },
      cache: 'no-store',
    })
    if (res.ok) {
      const json = await res.json()
      const val = json?.Results?.series?.[0]?.data?.[0]?.value
      if (val) {
        unemploymentRate = parseFloat(val)
        blsSource = 'BLS LAUS (live) + BLS OES 2023'
      }
    }
    console.log(`[BLS] LAUS ${series} → ${unemploymentRate}%`)
  } catch (err) {
    console.warn('[BLS] LAUS fetch failed, using national fallback:', err)
  }

  const rnWage = STATE_RN_WAGES[st] ?? 81_200
  const mdFactor = STATE_MD_FACTOR[st] ?? 1.0
  const mdComp = Math.round(236_000 * mdFactor)

  return {
    unemploymentRate,
    averageRNWage: rnWage,
    averageMDCompensation: mdComp,
    healthcareJobGrowth: HEALTHCARE_JOB_GROWTH_PCT,
    rnPer100k: RN_PER_100K,
    blsSource,
  }
}
