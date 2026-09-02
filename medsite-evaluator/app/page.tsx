import Link from 'next/link'

const FEATURES = [
  { icon: '📊', title: 'Composite Scoring',   desc: '8-category weighted model scored 0–10 with actionable signals' },
  { icon: '🏥', title: 'Market Intelligence', desc: 'Demographics, disease prevalence, and growth projections from U.S. Census ACS + CDC PLACES' },
  { icon: '🤝', title: 'Referral Network',    desc: 'NPPES physician density and proximity to hospitals and ASCs' },
  { icon: '💰', title: 'Financial Modeling',  desc: 'NPV, IRR, payback period, and 5-year cash-flow projections' },
  { icon: '⚖️', title: 'Payor Mix Analysis',  desc: 'Commercial / Medicare / Medicaid blended reimbursement modeling' },
  { icon: '🤖', title: 'AI Recommendations',  desc: 'Claude Opus 4.8-powered narrative analysis and next-step guidance' },
]

const TIERS = [
  {
    name: 'Free',
    price: '$0',
    period: '/mo',
    cta: 'Get started',
    href: '/register',
    highlight: false,
    features: ['3 evaluations/mo', 'Executive Summary tab', 'Market Demand tab', 'Competition tab'],
  },
  {
    name: 'Advanced',
    price: '$299',
    period: '/mo',
    cta: 'Start trial',
    href: '/register',
    highlight: true,
    features: ['Unlimited evaluations', 'All 8 analytics tabs', 'CSV / PDF export', 'Email support'],
  },
  {
    name: 'Pro',
    price: '$799',
    period: '/mo',
    cta: 'Contact sales',
    href: '/register',
    highlight: false,
    features: ['Everything in Advanced', 'AI Recommendations tab', 'Risk & Growth tabs', 'Payor Mix modeling', 'Team seats (5)'],
  },
]

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#0f1117] text-slate-200">
      {/* Nav */}
      <nav className="border-b border-[#2c3047] px-6 py-4 flex items-center justify-between max-w-7xl mx-auto">
        <div className="flex items-center gap-2">
          <span className="text-[#00b4d8] text-2xl font-bold tracking-tight">MedSite</span>
          <span className="text-slate-400 text-sm mt-1">Evaluator</span>
        </div>
        <div className="flex items-center gap-4">
          <Link href="/results/demo" className="text-slate-400 hover:text-slate-200 text-sm transition-colors">Live Demo</Link>
          <Link href="/login" className="text-slate-400 hover:text-slate-200 text-sm transition-colors">Sign in</Link>
          <Link href="/register" className="bg-[#00b4d8] hover:bg-[#009ab9] text-white text-sm px-4 py-2 rounded-lg font-medium transition-colors">
            Get started free
          </Link>
        </div>
      </nav>

      {/* Hero */}
      <section className="max-w-5xl mx-auto px-6 pt-24 pb-20 text-center">
        <div className="inline-flex items-center gap-2 bg-[#1a1d26] border border-[#2c3047] rounded-full px-4 py-1.5 text-xs text-[#00b4d8] mb-8">
          <span className="w-1.5 h-1.5 rounded-full bg-[#00b4d8] animate-pulse" />
          Powered by U.S. Census ACS · NPPES · CMS · Claude AI
        </div>
        <h1 className="text-5xl font-bold leading-tight mb-6">
          Healthcare Real Estate<br />
          <span className="text-[#00b4d8]">Site Selection Intelligence</span>
        </h1>
        <p className="text-slate-400 text-xl max-w-2xl mx-auto mb-10">
          Score any U.S. location for clinic, ASC, or specialty practice viability in minutes —
          not months. Data-driven composite scoring across 8 categories.
        </p>
        <div className="flex items-center justify-center gap-4">
          <Link href="/results/demo" className="bg-[#00b4d8] hover:bg-[#009ab9] text-white px-8 py-3 rounded-lg font-semibold text-lg transition-colors">
            View Live Demo
          </Link>
          <Link href="/register" className="border border-[#2c3047] hover:border-[#00b4d8] text-slate-300 px-8 py-3 rounded-lg font-semibold text-lg transition-colors">
            Start for Free
          </Link>
        </div>
      </section>

      {/* Features */}
      <section className="max-w-7xl mx-auto px-6 pb-24">
        <h2 className="text-2xl font-bold text-center mb-12 text-slate-200">Everything you need to evaluate a site</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {FEATURES.map(f => (
            <div key={f.title} className="bg-[#1a1d26] border border-[#2c3047] rounded-xl p-6 hover:border-[#00b4d8]/40 transition-colors">
              <div className="text-3xl mb-3">{f.icon}</div>
              <h3 className="font-semibold text-slate-200 mb-2">{f.title}</h3>
              <p className="text-slate-400 text-sm leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Pricing */}
      <section className="max-w-6xl mx-auto px-6 pb-28">
        <h2 className="text-2xl font-bold text-center mb-4 text-slate-200">Simple, transparent pricing</h2>
        <p className="text-slate-400 text-center mb-12">Start free. Upgrade when you need it.</p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {TIERS.map(t => (
            <div key={t.name} className={`rounded-xl border p-8 flex flex-col ${t.highlight ? 'border-[#00b4d8] bg-[#00b4d8]/5' : 'border-[#2c3047] bg-[#1a1d26]'}`}>
              <div className="mb-6">
                <div className="font-semibold text-slate-300 mb-2">{t.name}</div>
                <div className="flex items-end gap-1">
                  <span className="text-3xl font-bold text-slate-100">{t.price}</span>
                  <span className="text-slate-400 mb-1">{t.period}</span>
                </div>
              </div>
              <ul className="space-y-3 mb-8 flex-1">
                {t.features.map(f => (
                  <li key={f} className="flex items-start gap-2 text-sm text-slate-300">
                    <span className="text-[#00b4d8] mt-0.5">✓</span> {f}
                  </li>
                ))}
              </ul>
              <Link href={t.href} className={`text-center py-2.5 rounded-lg font-medium text-sm transition-colors ${t.highlight ? 'bg-[#00b4d8] hover:bg-[#009ab9] text-white' : 'border border-[#2c3047] hover:border-[#00b4d8] text-slate-300'}`}>
                {t.cta}
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#2c3047] px-6 py-8 text-center text-slate-500 text-sm">
        <p>MedSite Evaluator — Healthcare Real Estate Intelligence</p>
        <p className="mt-1 text-xs">Demo data only. Not investment advice. Always conduct independent due diligence.</p>
      </footer>
    </div>
  )
}
