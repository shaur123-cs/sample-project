import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'
import { getMockEvaluation } from '../lib/mock-data'

const prisma = new PrismaClient()

async function main() {
  const hash = await bcrypt.hash('demo1234', 12)

  const user = await prisma.user.upsert({
    where: { email: 'demo@medsite.dev' },
    update: {},
    create: {
      email: 'demo@medsite.dev',
      name: 'Demo User',
      passwordHash: hash,
      verified: true,
      tier: 'PRO',
    },
  })

  console.log('Seeded demo user:', user.email)

  const mock = getMockEvaluation()
  await prisma.evaluation.upsert({
    where: { id: 'seed-demo-eval' },
    update: {},
    create: {
      id: 'seed-demo-eval',
      userId: user.id,
      siteName: mock.siteName,
      address: mock.address,
      city: mock.city,
      state: mock.state,
      zip: '78701',
      specialty: mock.specialty,
      squareFeet: 10000,
      leaseOrBuy: 'lease',
      tradeAreaMiles: 10,
      scoresJson: JSON.stringify(mock.scores),
      dataJson: JSON.stringify(mock.data),
      compositeScore: mock.compositeScore,
      status: 'complete',
    },
  })

  console.log('Seeded demo evaluation:', mock.siteName)
}

main().catch(console.error).finally(() => prisma.$disconnect())
