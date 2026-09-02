import { fetchDemographics } from './census'
import { fetchNearbyProviders } from './nppes'
import { fetchDiseasePrevalence } from './cdc'
import { geocodeAddress } from './geocode'
import { fetchSiteAccessData } from './siteaccess'
import { fetchBLSWorkforceData } from './bls'
import { fetchHRSAData } from './hrsa'
import { buildRegulatoryData } from './regulatory'
import { getCompetitors } from '../competition/engine'
import { computeMarketDemandDetail } from '../market-demand/scorer'
import { MOCK_ANALYSIS_DATA } from '../mock-data'
import type { AnalysisData } from '../types'

export interface FetchOptions {
  address: string
  city: string
  state: string
  specialty: string
}

export async function fetchAnalysisData(opts: FetchOptions & { tradeAreaMiles?: number }): Promise<{ data: AnalysisData; isLive: boolean }> {
  // ── Step 1: Geocode first (Nominatim) to get lat/lng ─────────────────────
  // Must be sequential with demographics because we pass lat/lng to Census
  // coordinate-based FIPS lookup (more reliable than Census address geocoder).
  const [geo, providers] = await Promise.all([
    geocodeAddress(opts.address, opts.city, opts.state),
    fetchNearbyProviders(opts.city, opts.state, opts.specialty),
  ])

  console.log(`[MedSite] geo=${!!geo} (${geo?.lat},${geo?.lng}) providers=${!!providers}`)

  // ── Step 2: Census — pass lat/lng so we use the coordinates FIPS endpoint ─
  const demographics = await fetchDemographics(
    opts.address,
    opts.city,
    opts.state,
    geo ? { lat: geo.lat, lng: geo.lng } : undefined
  )

  // demographics is now non-null whenever FIPS resolved (even if ACS failed, censusAvailable=false)
  // It is only null when both Nominatim and Census geocoders failed entirely.
  const censusOk = demographics?.censusAvailable === true
  const anyLive  = !!(demographics || providers)
  console.log(`[MedSite] demographics=${!!demographics} censusAvailable=${censusOk} anyLive=${anyLive}`)

  if (!anyLive) {
    console.log('[MedSite] All live APIs failed — returning MOCK_ANALYSIS_DATA (isLive=false)')
    return { data: MOCK_ANALYSIS_DATA, isLive: false }
  }

  // Real population — 0 when ACS failed (callers check censusAvailable before displaying).
  // Do NOT fall back to MOCK values; that causes mock data to silently masquerade as Census data.
  const totalPop   = demographics?.demographics.totalPopulation ?? 0
  const adultPop   = demographics?.demographics.adultPopulation ?? (totalPop > 0 ? Math.round(totalPop * 0.78) : 0)
  const fips5      = demographics?.fips5 ?? ''
  const countyName = demographics?.countyName ?? opts.city   // fallback: entered city name

  console.log(`[MedSite] totalPop=${totalPop} adultPop=${adultPop} county="${countyName}" FIPS=${fips5} censusAvailable=${censusOk}`)

  // ── Step 3: CDC + competition + site access + BLS + HRSA in parallel ──────
  // CDC runs whenever we have FIPS (even if ACS failed) — FIPS is preserved in the partial result.
  const [diseaseResult, competitionResult, siteAccess, blsData, hrsaData] = await Promise.all([
    demographics?.stateFips
      ? fetchDiseasePrevalence(opts.city, opts.state, totalPop, {
          stateFips:       demographics.stateFips,
          countyFips:      demographics.countyFips,
          adultPopulation: adultPop,
        })
      : Promise.resolve({ conditions: [], cdcSource: 'none' as const, geographicLevel: 'none', datasetUsed: 'none', measuresMatched: 0, queryStatus: 'FIPS_MISSING' as const }),
    geo
      ? getCompetitors({ lat: geo.lat, lng: geo.lng, tradeAreaMiles: opts.tradeAreaMiles ?? 10, subtype: opts.specialty, targetPopulation: totalPop })
      : Promise.resolve(null),
    geo ? fetchSiteAccessData(geo.lat, geo.lng) : Promise.resolve(null),
    fetchBLSWorkforceData(opts.state),
    demographics ? fetchHRSAData(demographics.stateFips, demographics.countyFips) : Promise.resolve(null),
  ])

  console.log(`[MedSite] cdcSource=${diseaseResult.cdcSource} queryStatus=${diseaseResult.queryStatus} cdcCount=${diseaseResult.conditions.length} competition=${!!competitionResult}`)

  // ── Step 4: Assemble AnalysisData ─────────────────────────────────────────
  const data: AnalysisData = {
    demographics: demographics
      ? {
          ...demographics.demographics,
          diseasePrevalence:  diseaseResult.conditions,
          annualizedGrowthPct: demographics.annualizedGrowthPct ?? null,
          censusAvailable:     demographics.censusAvailable,
          countyName:          demographics.countyName,
          stateFips:           demographics.stateFips,
          countyFips:          demographics.countyFips,
          fips5:               demographics.fips5,
          growthTrace:         demographics.growthTrace,
        }
      : {
          // FIPS resolution failed entirely — no real data at all.
          // Use labelled mock values only so the UI can identify this as demo mode.
          ...MOCK_ANALYSIS_DATA.demographics,
          censusAvailable: false,
        },

    competition: geo && competitionResult
      ? {
          selectedSubtype: competitionResult.selectedSubtype,
          competitors: competitionResult.competitors
            .filter(c => c.relationship !== 'IRRELEVANT')
            .map(c => ({
              name:            c.name,
              distance:        c.distanceMiles,
              specialty:       c.detectedSpecialty,
              rating:          c.rating,
              lat:             c.lat,
              lng:             c.lng,
              relationship:    c.relationship,
              confidence:      c.confidence,
              confidenceScore: c.confidenceScore,
              source:          c.source,
              googlePlaceId:   c.googlePlaceId,
              osmElementId:    c.osmElementId,
            })),
          directCount:          competitionResult.directCount,
          indirectCount:        competitionResult.indirectCount,
          referralCount:        competitionResult.referralCount,
          marketSaturationScore: competitionResult.saturationScore,
          estimatedMarketShare:  competitionResult.estimatedMarketShare,
          dataQuality:           competitionResult.dataQuality,
        }
      : MOCK_ANALYSIS_DATA.competition,

    referrals: providers
      ? {
          physiciansWithin5Miles:  providers.physiciansWithin5Miles,
          physiciansWithin10Miles: providers.physiciansWithin10Miles,
          nearbyHospitals:         MOCK_ANALYSIS_DATA.referrals.nearbyHospitals,
          specialtyBreakdown:      providers.specialtyBreakdown,
          estimatedMonthlyReferrals: providers.estimatedMonthlyReferrals,
        }
      : MOCK_ANALYSIS_DATA.referrals,

    financial:        MOCK_ANALYSIS_DATA.financial,

    workforce: blsData ? {
      availableRNs:          Math.round(totalPop / 100_000 * blsData.rnPer100k),
      availableMDs:          providers?.physiciansWithin10Miles ?? Math.round(totalPop / 100_000 * 270),
      averageRNWage:         blsData.averageRNWage,
      averageMDCompensation: blsData.averageMDCompensation,
      unemploymentRate:      blsData.unemploymentRate,
      healthcareJobGrowth:   blsData.healthcareJobGrowth,
      supplyDemandRatio:     Math.round(Math.min(1.2, 0.60 + blsData.unemploymentRate / 10) * 100) / 100,
      hpsa: hrsaData ? {
        primaryCare:  hrsaData.primaryCare,
        mentalHealth: hrsaData.mentalHealth,
        score:        hrsaData.score,
        shortage:     hrsaData.shortage,
      } : undefined,
    } : MOCK_ANALYSIS_DATA.workforce,

    regulatory:        buildRegulatoryData(opts.state),
    payor:             MOCK_ANALYSIS_DATA.payor,
    risks:             MOCK_ANALYSIS_DATA.risks,
    growthProjections: MOCK_ANALYSIS_DATA.growthProjections,
    aiRecommendations: MOCK_ANALYSIS_DATA.aiRecommendations,
    siteLat:           geo?.lat,
    siteLng:           geo?.lng,
    siteAccess:        siteAccess ?? undefined,
  }

  // ── Step 5: Compute specialty-aware Market Demand Detail ──────────────────
  data.marketDemandDetail = computeMarketDemandDetail(
    data.demographics,
    opts.specialty,
    diseaseResult.cdcSource,
    data.demographics.annualizedGrowthPct ?? null,
    {
      countyName:  demographics?.countyName ?? opts.city,
      siteCity:    opts.city,
      state:       opts.state,
      stateFips:   demographics?.stateFips,
      countyFips:  demographics?.countyFips,
      fips5:       demographics?.fips5,
      cdcDataset:  diseaseResult.datasetUsed,
      cdcRecords:  diseaseResult.measuresMatched,
    }
  )

  return { data, isLive: true }
}
