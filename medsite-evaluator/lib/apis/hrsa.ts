// HRSA (Health Resources & Services Administration) — Free, no API key required
// Source: data.hrsa.gov — Health Professional Shortage Area (HPSA) designations
// CSVs are cached in memory for 24 hours to avoid re-downloading on every request

const HPSA_PC_URL = 'https://data.hrsa.gov/DataDownload/DD_Files/BCD_HPSA_FCT_DET_PC.csv'
const HPSA_MH_URL = 'https://data.hrsa.gov/DataDownload/DD_Files/BCD_HPSA_FCT_DET_MH.csv'
const CACHE_TTL = 24 * 60 * 60 * 1000 // 24 hours

interface HPSARecord {
  fips5: string    // full 5-digit FIPS (state + county)
  status: string   // "Designated", "Proposed for Withdrawal", etc.
  score: number    // 0–25 (higher = worse shortage)
  type: string     // "Geographic Area", "Population Group", "Facility"
}

let pcCache: { records: HPSARecord[]; at: number } | null = null
let mhCache: { records: HPSARecord[]; at: number } | null = null

function parseCSVLine(line: string): string[] {
  const cols: string[] = []
  let inQuote = false
  let cur = ''
  for (const ch of line) {
    if (ch === '"') { inQuote = !inQuote; continue }
    if (ch === ',' && !inQuote) { cols.push(cur.trim()); cur = ''; continue }
    cur += ch
  }
  cols.push(cur.trim())
  return cols
}

function parseHPSA(csv: string): HPSARecord[] {
  const lines = csv.split('\n')
  if (lines.length < 2) return []

  const headers = parseCSVLine(lines[0]).map(h => h.toLowerCase())

  // HRSA column name variants across file versions
  const idx = (terms: string[]) => {
    for (const t of terms) {
      const i = headers.findIndex(h => h.includes(t))
      if (i !== -1) return i
    }
    return -1
  }

  const iStatus   = idx(['hpsa status'])
  const iScore    = idx(['hpsa score'])
  const iType     = idx(['designation type'])
  const iState    = idx(['common state fips', 'state fips'])
  const iCounty   = idx(['county equivalent fips', 'county fips'])

  if (iState === -1 || iCounty === -1) {
    console.warn('[HRSA] Could not locate FIPS columns in CSV header')
    return []
  }

  const records: HPSARecord[] = []
  for (let i = 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue
    const cols = parseCSVLine(lines[i])
    const status = cols[iStatus] ?? ''
    if (!status.toLowerCase().includes('designated')) continue  // skip withdrawn/proposed

    const sf = (cols[iState] ?? '').padStart(2, '0')
    const cf = (cols[iCounty] ?? '').padStart(3, '0')
    if (!sf || !cf || sf === '00') continue

    records.push({
      fips5: sf + cf,
      status,
      score: parseFloat(cols[iScore] ?? '0') || 0,
      type:  cols[iType] ?? 'Unknown',
    })
  }
  return records
}

async function loadCSV(url: string, cache: typeof pcCache): Promise<{ records: HPSARecord[]; at: number }> {
  if (cache && Date.now() - cache.at < CACHE_TTL) return cache
  console.log('[HRSA] Downloading', url.split('/').pop())
  const res = await fetch(url, {
    headers: { 'User-Agent': 'MedSiteEvaluator/1.0' },
    cache: 'no-store',
  })
  if (!res.ok) throw new Error(`HRSA HTTP ${res.status}`)
  const text = await res.text()
  const records = parseHPSA(text)
  console.log(`[HRSA] Parsed ${records.length} designated HPSA records`)
  return { records, at: Date.now() }
}

export interface HRSAData {
  primaryCare: boolean
  mentalHealth: boolean
  score: number                              // highest PC HPSA score for the county (0–25)
  shortage: 'none' | 'mild' | 'moderate' | 'severe'
}

export async function fetchHRSAData(stateFips: string, countyFips: string): Promise<HRSAData | null> {
  const fips5 = stateFips.padStart(2, '0') + countyFips.padStart(3, '0')

  try {
    const [pc, mh] = await Promise.all([
      loadCSV(HPSA_PC_URL, pcCache).then(r => { pcCache = r; return r }),
      loadCSV(HPSA_MH_URL, mhCache).then(r => { mhCache = r; return r }),
    ])

    const pcMatches = pc.records.filter(r => r.fips5 === fips5)
    const mhMatches = mh.records.filter(r => r.fips5 === fips5)

    const primaryCare  = pcMatches.length > 0
    const mentalHealth = mhMatches.length > 0
    const score = pcMatches.length > 0 ? Math.max(...pcMatches.map(r => r.score)) : 0

    const shortage: HRSAData['shortage'] =
      score === 0  ? 'none' :
      score <= 9   ? 'mild' :
      score <= 18  ? 'moderate' : 'severe'

    console.log(`[HRSA] ${fips5} → PC: ${primaryCare} (score ${score}), MH: ${mentalHealth}`)
    return { primaryCare, mentalHealth, score, shortage }
  } catch (err) {
    console.warn('[HRSA] Failed:', err)
    return null
  }
}
