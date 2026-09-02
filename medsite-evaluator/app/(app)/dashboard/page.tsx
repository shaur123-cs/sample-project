import { redirect } from 'next/navigation'
import Link from 'next/link'
import { getSession } from '@/lib/auth'
import { prisma } from '@/lib/db'

function scoreColor(s: number) {
  if (s >= 8) return 'text-emerald-400'
  if (s >= 6) return 'text-[#00b4d8]'
  if (s >= 4) return 'text-amber-400'
  return 'text-red-400'
}

export default async function DashboardPage() {
  const user = await getSession()
  if (!user) redirect('/login')

  const evaluations = await prisma.evaluation.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: 'desc' },
    select: { id: true, siteName: true, city: true, state: true, specialty: true, compositeScore: true, createdAt: true, status: true },
  })

  return (
    <div className="max-w-6xl mx-auto px-6 py-10">
      {/* Header */}
      <div className="flex items-start justify-between mb-10">
        <div>
          <h1 className="text-2xl font-bold text-slate-200">Welcome back, {user.name.split(' ')[0]}</h1>
          <p className="text-slate-400 mt-1">
            {user.tier} plan · {evaluations.length} evaluation{evaluations.length !== 1 ? 's' : ''}
          </p>
        </div>
        <Link href="/evaluate" className="bg-[#00b4d8] hover:bg-[#009ab9] text-white px-5 py-2 rounded-lg font-medium text-sm transition-colors">
          + New Evaluation
        </Link>
      </div>

      {/* Tier badge */}
      {user.tier === 'FREE' && (
        <div className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-5 mb-8 flex items-center justify-between">
          <div>
            <p className="text-slate-200 font-medium text-sm">You're on the Free plan</p>
            <p className="text-slate-400 text-sm mt-0.5">3 tabs visible per evaluation. Upgrade for full 12-tab access and unlimited evaluations.</p>
          </div>
          <button className="border border-[#00b4d8] text-[#00b4d8] hover:bg-[#00b4d8] hover:text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors shrink-0 ml-6">
            Upgrade plan
          </button>
        </div>
      )}

      {/* Demo shortcut */}
      <div className="bg-[#00b4d8]/5 border border-[#00b4d8]/30 rounded-xl p-5 mb-8">
        <p className="text-slate-300 text-sm font-medium mb-1">Try the full 12-tab demo</p>
        <p className="text-slate-400 text-sm mb-3">See a pre-built orthopedic surgery site evaluation in Austin, TX with all charts, scores, and AI recommendations.</p>
        <Link href="/results/demo" className="text-[#00b4d8] hover:underline text-sm font-medium">Open demo dashboard →</Link>
      </div>

      {/* Evaluations list */}
      {evaluations.length === 0 ? (
        <div className="bg-[#1a1d26] border border-[#2c3047] border-dashed rounded-xl p-12 text-center">
          <p className="text-slate-400 mb-4">No evaluations yet</p>
          <Link href="/evaluate" className="bg-[#00b4d8] hover:bg-[#009ab9] text-white px-6 py-2.5 rounded-lg font-medium text-sm transition-colors">
            Run your first evaluation
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          <h2 className="text-slate-400 text-sm font-medium uppercase tracking-wider mb-4">Recent Evaluations</h2>
          {evaluations.map(ev => (
            <Link key={ev.id} href={`/results/${ev.id}`}
              className="flex items-center justify-between bg-[#1a1d26] border border-[#2c3047] hover:border-[#00b4d8]/40 rounded-xl px-6 py-4 transition-colors group"
            >
              <div>
                <p className="text-slate-200 font-medium group-hover:text-[#00b4d8] transition-colors">{ev.siteName}</p>
                <p className="text-slate-500 text-sm mt-0.5">{ev.specialty} · {ev.city}, {ev.state} · {new Date(ev.createdAt).toLocaleDateString()}</p>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-right">
                  <div className={`text-2xl font-bold ${scoreColor(ev.compositeScore ?? 0)}`}>
                    {ev.compositeScore?.toFixed(1) ?? '—'}
                  </div>
                  <div className="text-slate-500 text-xs">/ 10</div>
                </div>
                <span className="text-slate-600 group-hover:text-[#00b4d8] transition-colors">→</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
