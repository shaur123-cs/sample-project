'use client'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' })
    router.push('/login')
  }

  const navItems = [
    { href: '/dashboard', label: 'Dashboard' },
    { href: '/evaluate',  label: 'New Evaluation' },
  ]

  return (
    <div className="min-h-screen bg-[#0f1117]">
      <nav className="border-b border-[#2c3047] bg-[#16191f] px-6 py-0 flex items-center gap-6 h-14 sticky top-0 z-50">
        <Link href="/dashboard" className="text-[#00b4d8] font-bold text-lg tracking-tight shrink-0">MedSite</Link>
        <div className="flex items-center gap-1 flex-1">
          {navItems.map(n => (
            <Link key={n.href} href={n.href}
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${pathname.startsWith(n.href) ? 'bg-[#2c3047] text-slate-200' : 'text-slate-400 hover:text-slate-200 hover:bg-[#1a1d26]'}`}
            >
              {n.label}
            </Link>
          ))}
        </div>
        <button onClick={handleLogout} className="text-slate-500 hover:text-slate-300 text-sm transition-colors">Sign out</button>
      </nav>
      <main>{children}</main>
    </div>
  )
}
