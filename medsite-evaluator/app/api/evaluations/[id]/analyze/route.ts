import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { getMockEvaluation } from '@/lib/mock-data'
import Anthropic from '@anthropic-ai/sdk'

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const user = await getSession()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  if (user.tier !== 'PRO') {
    return NextResponse.json({ error: 'AI Recommendations require a Pro subscription.' }, { status: 403 })
  }

  if (!process.env.ANTHROPIC_API_KEY) {
    // Return mock AI text when key not configured
    const mock = getMockEvaluation(params.id)
    return NextResponse.json({ recommendations: mock.data.aiRecommendations })
  }

  const row = await prisma.evaluation.findFirst({ where: { id: params.id, userId: user.id } })
  if (!row) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const data = row.dataJson ? JSON.parse(row.dataJson) : {}
  const scores = row.scoresJson ? JSON.parse(row.scoresJson) : []

  const client = new Anthropic()

  const prompt = `You are a healthcare real estate analyst. Provide a concise executive analysis for the following site evaluation.

Site: ${row.siteName}, ${row.city}, ${row.state}
Specialty: ${row.specialty}
Composite Score: ${row.compositeScore}/10

Category Scores:
${scores.map((s: { label: string; score: number }) => `- ${s.label}: ${s.score}/10`).join('\n')}

Key Data Points:
- Trade area population: ${data.demographics?.totalPopulation?.toLocaleString()}
- Target population (45-74): ${data.demographics?.targetPopulation?.toLocaleString()}
- Direct competitors: ${data.competition?.competitors?.length}
- Estimated market share: ${data.competition?.estimatedMarketShare}%
- NPV: $${(data.financial?.npv / 1000).toFixed(0)}K
- IRR: ${data.financial?.irr}%
- Payback: ${data.financial?.paybackYears} years

Respond in markdown with: verdict, key strengths (3), key risks (2), and recommended next steps (5).`

  try {
    const message = await client.messages.create({
      model: 'claude-opus-4-8',
      max_tokens: 1024,
      messages: [{ role: 'user', content: prompt }],
    })

    const text = message.content.find(b => b.type === 'text')?.text ?? ''
    return NextResponse.json({ recommendations: text })
  } catch (err) {
    console.error('Anthropic API error:', err)
    return NextResponse.json({ error: 'AI analysis failed' }, { status: 500 })
  }
}
