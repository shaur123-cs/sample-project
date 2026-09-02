import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { MOCK_ANALYSIS_DATA } from '@/lib/mock-data'
import { fetchAnalysisData } from '@/lib/apis'
import { computeFinancials } from '@/lib/financial'
import { computeScores, computeComposite } from '@/lib/scoring/engine'
import type { EvaluationInput } from '@/lib/types'

export async function GET() {
  const user = await getSession()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const evaluations = await prisma.evaluation.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: 'desc' },
    select: { id: true, siteName: true, city: true, state: true, specialty: true, compositeScore: true, createdAt: true, status: true },
  })

  return NextResponse.json({ evaluations })
}

export async function POST(req: NextRequest) {
  const user = await getSession()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body: EvaluationInput = await req.json().catch(() => null)
  if (!body?.siteName || !body?.address || !body?.specialty) {
    return NextResponse.json({ error: 'siteName, address, and specialty are required' }, { status: 400 })
  }

  // Fetch real data from Census, CDC PLACES, NPPES — falls back to mock if APIs unavailable
  const { data: liveData, isLive } = await fetchAnalysisData({
    address: body.address,
    city: body.city || '',
    state: body.state || 'TX',
    specialty: body.specialty,
    tradeAreaMiles: body.tradeAreaMiles || 10,
  })
  const data = { ...liveData }

  // Compute financials from user inputs if the key revenue fields are present
  if (body.numDoctors && body.avgConsultationFee) {
    data.financial = computeFinancials(body)
  }

  console.log(isLive ? '[MedSite] Live API data fetched' : '[MedSite] Using mock data (APIs unavailable)')

  const scores = computeScores(data)
  const compositeScore = computeComposite(scores)

  const evaluation = await prisma.evaluation.create({
    data: {
      userId: user.id,
      siteName: body.siteName,
      address: body.address,
      city: body.city || '',
      state: body.state || '',
      zip: body.zip || '',
      specialty: body.specialty,
      squareFeet: body.squareFeet || 5000,
      leaseOrBuy: body.leaseOrBuy || 'lease',
      tradeAreaMiles: body.tradeAreaMiles || 5,
      notes: body.notes,
      scoresJson: JSON.stringify(scores),
      dataJson: JSON.stringify(data),
      compositeScore,
      isLive,
      status: 'complete',
    },
  })

  return NextResponse.json({ evaluation: { id: evaluation.id, compositeScore } }, { status: 201 })
}
