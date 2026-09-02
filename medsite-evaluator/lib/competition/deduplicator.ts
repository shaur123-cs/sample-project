import type { ClassifiedCompetitor } from './types'

function normalizeName(name: string): string {
  return name.toLowerCase()
    .replace(/\b(llc|inc|corp|ltd|pllc|pa|pc|dba)\b/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function coordsClose(lat1: number, lng1: number, lat2: number, lng2: number, thresholdMi = 0.1): boolean {
  const R = 3958.8
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLng = (lng2 - lng1) * Math.PI / 180
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) < thresholdMi
}

function nameSimilar(a: string, b: string): boolean {
  const na = normalizeName(a)
  const nb = normalizeName(b)
  if (na === nb) return true
  if (na.length > 4 && nb.length > 4 && (na.includes(nb) || nb.includes(na))) return true
  return false
}

export function deduplicateCompetitors(list: ClassifiedCompetitor[]): ClassifiedCompetitor[] {
  const merged: ClassifiedCompetitor[] = []

  for (const c of list) {
    const dup = merged.find(m => {
      if (c.googlePlaceId && m.googlePlaceId && c.googlePlaceId === m.googlePlaceId) return true
      if (c.osmElementId && m.osmElementId && c.osmElementId === m.osmElementId) return true
      return coordsClose(c.lat, c.lng, m.lat, m.lng) && nameSimilar(c.name, m.name)
    })

    if (!dup) {
      merged.push(c)
    } else {
      const preferNew = c.confidenceScore > dup.confidenceScore || (c.source === 'google' && dup.source === 'osm')
      const idx = merged.indexOf(dup)
      merged[idx] = {
        ...(preferNew ? { ...dup, ...c } : dup),
        source: 'merged',
        googlePlaceId: c.googlePlaceId ?? dup.googlePlaceId,
        osmElementId: c.osmElementId ?? dup.osmElementId,
        confidenceScore: Math.max(c.confidenceScore, dup.confidenceScore),
        reasons: [...new Set([...dup.reasons, ...c.reasons])],
      }
    }
  }

  return merged
}
