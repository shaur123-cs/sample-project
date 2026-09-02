import { NextRequest, NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import { prisma } from '@/lib/db'
import { signToken, sessionCookieOptions, checkRateLimit } from '@/lib/auth'

export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for') ?? 'unknown'
  if (!checkRateLimit(`register:${ip}`, 5, 60_000)) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 })
  }

  const body = await req.json().catch(() => null)
  if (!body) return NextResponse.json({ error: 'Invalid body' }, { status: 400 })

  const { email, password, name } = body as { email?: string; password?: string; name?: string }

  if (!email || !password || !name) {
    return NextResponse.json({ error: 'name, email, and password are required' }, { status: 400 })
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: 'Invalid email' }, { status: 400 })
  }
  if (password.length < 8) {
    return NextResponse.json({ error: 'Password must be at least 8 characters' }, { status: 400 })
  }

  const existing = await prisma.user.findUnique({ where: { email: email.toLowerCase() } })
  if (existing) {
    return NextResponse.json({ error: 'Email already registered' }, { status: 409 })
  }

  const passwordHash = await bcrypt.hash(password, 12)
  const user = await prisma.user.create({
    data: { email: email.toLowerCase(), name: name.trim(), passwordHash, verified: true },
  })

  const token = await signToken({ id: user.id, email: user.email, name: user.name, tier: user.tier as 'FREE' | 'ADVANCED' | 'PRO' })
  const res = NextResponse.json({ user: { id: user.id, email: user.email, name: user.name, tier: user.tier } })
  res.cookies.set(sessionCookieOptions(token))
  return res
}
