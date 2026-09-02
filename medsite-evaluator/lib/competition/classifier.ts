import type { RawPlace, ClassifiedCompetitor, CompetitionRelationship, ClassificationConfidence } from './types'
import { getTaxonomy } from './taxonomy'

export const DIRECT_THRESHOLD = 0.55

const DEBUG = process.env.NODE_ENV === 'development'

function normalizeName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim()
}

function containsPhrase(text: string, phrase: string): boolean {
  const normText = ' ' + normalizeName(text) + ' '
  const normPhrase = ' ' + normalizeName(phrase) + ' '
  return normText.includes(normPhrase)
}

function toConfidence(score: number): ClassificationConfidence {
  if (score >= 0.75) return 'HIGH'
  if (score >= 0.45) return 'MEDIUM'
  return 'LOW'
}

export function classifyPlace(
  place: RawPlace,
  subtype: string,
  distanceMiles: number
): Omit<ClassifiedCompetitor, 'id' | 'name' | 'lat' | 'lng' | 'address' | 'rating' | 'ratingCount' | 'source' | 'googlePlaceId' | 'osmElementId'> {
  const tax = getTaxonomy(subtype)
  const name = place.name
  const reasons: string[] = []

  const googleType = place.primaryType ?? ''
  const googleTypes = place.types ?? []
  const osmTags = place.osmTags ?? {}
  const osmHealthcare = osmTags['healthcare'] ?? osmTags['amenity'] ?? ''
  const osmSpeciality = osmTags['healthcare:speciality'] ?? ''

  // -- 1. Irrelevant checks first --
  for (const irrelevant of tax.irrelevantTypes) {
    if (googleType === irrelevant || googleTypes.includes(irrelevant)) {
      reasons.push(`irrelevant_google_type:${irrelevant}`)
      if (DEBUG) console.log(`[competition-classifier] "${name}" -> IRRELEVANT (${irrelevant})`)
      return { distanceMiles, relationship: 'IRRELEVANT', detectedSpecialty: irrelevant.replace(/_/g, ' '), confidence: 'HIGH', confidenceScore: 0.95, reasons }
    }
  }
  for (const phrase of tax.irrelevantNamePhrases) {
    if (containsPhrase(name, phrase)) {
      reasons.push(`irrelevant_name:${phrase}`)
      if (DEBUG) console.log(`[competition-classifier] "${name}" -> IRRELEVANT (name:"${phrase}")`)
      return { distanceMiles, relationship: 'IRRELEVANT', detectedSpecialty: phrase, confidence: 'HIGH', confidenceScore: 0.92, reasons }
    }
  }

  // -- 2. Direct signals --
  let confidenceScore = 0.0

  for (const tagExpr of tax.osmDirectTags) {
    const [k, v] = tagExpr.split('=')
    if (osmTags[k] === v) {
      confidenceScore = Math.max(confidenceScore, 0.92)
      reasons.push(`osm_direct_tag:${tagExpr}`)
    }
  }

  if (osmSpeciality) {
    for (const val of tax.osmSpecialityValues) {
      if (osmSpeciality.toLowerCase().includes(val.toLowerCase())) {
        confidenceScore = Math.max(confidenceScore, 0.88)
        reasons.push(`osm_speciality:${osmSpeciality}`)
      }
    }
  }

  if (googleType && tax.googleDirectTypes.includes(googleType)) {
    confidenceScore = Math.max(confidenceScore, 0.95)
    reasons.push(`google_primary_type:${googleType}`)
  }

  for (const gType of googleTypes) {
    if (tax.googleDirectTypes.includes(gType)) {
      confidenceScore = Math.max(confidenceScore, 0.85)
      reasons.push(`google_type:${gType}`)
    }
  }

  for (const phrase of tax.directNamePhrases) {
    if (containsPhrase(name, phrase)) {
      const weight = phrase.split(' ').length >= 3 ? 0.82 : 0.72
      confidenceScore = Math.max(confidenceScore, weight)
      reasons.push(`direct_name_phrase:"${phrase}"`)
    }
  }

  if (confidenceScore >= DIRECT_THRESHOLD) {
    if (DEBUG) console.log(`[competition-classifier] "${name}" -> DIRECT confidence=${confidenceScore.toFixed(2)} (${reasons.join(', ')})`)
    return { distanceMiles, relationship: 'DIRECT', detectedSpecialty: tax.displayName, confidence: toConfidence(confidenceScore), confidenceScore, reasons }
  }

  // -- 3. Indirect signals --
  let indirectScore = 0.0
  for (const ind of tax.indirectIndicators) {
    if (googleType === ind || googleTypes.includes(ind) || osmHealthcare === ind) {
      indirectScore = Math.max(indirectScore, 0.70)
      reasons.push(`indirect:${ind}`)
    }
  }
  if (indirectScore >= 0.5) {
    if (DEBUG) console.log(`[competition-classifier] "${name}" -> INDIRECT (${reasons.join(', ')})`)
    return { distanceMiles, relationship: 'INDIRECT', detectedSpecialty: googleType || osmHealthcare || 'Related Provider', confidence: toConfidence(indirectScore), confidenceScore: indirectScore, reasons }
  }

  // -- 4. Referral signals --
  let referralScore = 0.0
  for (const ref of tax.referralIndicators) {
    if (googleType === ref || googleTypes.includes(ref) || osmHealthcare === ref) {
      referralScore = Math.max(referralScore, 0.65)
      reasons.push(`referral:${ref}`)
    }
  }

  // PT-specific referral name patterns
  if (subtype === 'Physical Therapy / Rehab') {
    const ptReferralPhrases = ['orthopedic', 'orthopaedic', 'spine', 'sports medicine', 'neurology', 'pain management', 'pain clinic']
    for (const phrase of ptReferralPhrases) {
      if (containsPhrase(name, phrase)) {
        referralScore = Math.max(referralScore, 0.65)
        reasons.push(`referral_name:"${phrase}"`)
      }
    }
  }

  if (referralScore >= 0.5) {
    if (DEBUG) console.log(`[competition-classifier] "${name}" -> REFERRAL (${reasons.join(', ')})`)
    return { distanceMiles, relationship: 'REFERRAL', detectedSpecialty: googleType || osmHealthcare || 'Referral Provider', confidence: toConfidence(referralScore), confidenceScore: referralScore, reasons }
  }

  // -- 5. Generic medical with no specific evidence -> UNKNOWN --
  const isGenericMedical = ['medical_clinic', 'health', 'clinic', 'hospital', 'doctor'].includes(googleType)
    || ['clinic', 'hospital', 'centre', 'doctor'].includes(osmHealthcare)
  if (isGenericMedical) {
    if (DEBUG) console.log(`[competition-classifier] "${name}" -> UNKNOWN (generic, no specialty evidence)`)
    return { distanceMiles, relationship: 'UNKNOWN', detectedSpecialty: 'Medical Facility', confidence: 'LOW', confidenceScore: 0.1, reasons: ['generic_no_specialty_evidence'] }
  }

  const fitnessTypes = ['gym', 'fitness_center', 'yoga_studio', 'sports_club']
  if (fitnessTypes.some(t => googleType === t || googleTypes.includes(t))) {
    if (DEBUG) console.log(`[competition-classifier] "${name}" -> IRRELEVANT (fitness)`)
    return { distanceMiles, relationship: 'IRRELEVANT', detectedSpecialty: 'Fitness', confidence: 'HIGH', confidenceScore: 0.90, reasons: ['fitness_no_specialty_evidence'] }
  }

  if (DEBUG) console.log(`[competition-classifier] "${name}" -> UNKNOWN`)
  return { distanceMiles, relationship: 'UNKNOWN', detectedSpecialty: 'Unknown', confidence: 'LOW', confidenceScore: 0.0, reasons: ['no_evidence'] }
}
