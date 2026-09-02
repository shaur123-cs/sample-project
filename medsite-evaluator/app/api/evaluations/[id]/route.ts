import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { getMockEvaluation } from '@/lib/mock-data'
import type { EvaluationResult } from '@/lib/types'

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const { id } = params

  // Demo route — no auth required
  if (id === 'demo') {
    return NextResponse.json({ evaluation: getMockEvaluation('demo') })
  }

  const user = await getSession()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const row = await prisma.evaluation.findFirst({ where: { id, userId: user.id } })
  if (!row) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const result: EvaluationResult = {
    id: row.id,
    siteName: row.siteName,
    address: row.address,
    city: row.city,
    state: row.state,
    specialty: row.specialty,
    compositeScore: row.compositeScore ?? 0,
    scores: row.scoresJson ? JSON.parse(row.scoresJson) : [],
    data: row.dataJson ? JSON.parse(row.dataJson) : {},
    createdAt: row.createdAt.toISOString(),
    isMockData: !row.isLive,
  }

  return NextResponse.json({ evaluation: result })
}
