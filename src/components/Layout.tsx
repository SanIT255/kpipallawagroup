import { BarChart3, ClipboardList, FileSpreadsheet, LayoutDashboard, LogOut, Target, UserRound, Users } from 'lucide-react'
import { NavLink, Outlet, useNavigate } from 'react-router'
import { signOut, useProfile } from '../auth/AuthContext'
import { POSITIONS, positionsLabel } from '../lib/types'

export function Logo() {
  return (
    <span className="flex items-center gap-2.5 font-bold">
      <span className="flex size-8 items-center justify-center rounded-lg bg-white/12 ring-1 ring-white/20"><BarChart3 className="size-4" aria-hidden /></span>
      Monitor KPI
    </span>
  )
}

export function Layout() {
  const me = useProfile()
  const navigate = useNavigate()
  // Pengguna berikutnya di perangkat yang sama mulai dari dashboard-nya sendiri.
  const logout = () => void signOut().then(() => navigate('/', { replace: true }))
  const only = me.positions.length === 1 ? POSITIONS[me.positions[0]!] : null
  const nav = me.role === 'director'
    ? [
        { to: '/direktur', end: true, label: 'Dashboard', short: 'Dashboard', Icon: LayoutDashboard },
        { to: '/direktur/karyawan', label: 'Karyawan', short: 'Karyawan', Icon: Users },
        { to: '/direktur/target', label: 'Target KPI', short: 'Target', Icon: Target },
        { to: '/direktur/laporan', label: 'Laporan', short: 'Laporan', Icon: FileSpreadsheet },
        { to: '/akun', label: 'Akun Saya', short: 'Akun', Icon: UserRound },
      ]
    : [
        { to: '/saya', end: true, label: 'Dashboard', short: 'Dashboard', Icon: LayoutDashboard },
        { to: '/saya/riwayat', label: only?.historyLabel ?? 'Riwayat', short: 'Riwayat', Icon: ClipboardList },
        { to: '/akun', label: 'Akun Saya', short: 'Akun', Icon: UserRound },
      ]
  const subtitle = me.role === 'director' ? 'Direktur' : positionsLabel(me.positions)

  return (
    <div className="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col bg-navy p-4 text-white lg:flex">
        <div className="px-2 py-2"><Logo /></div>
        <nav aria-label="Menu utama" className="mt-6 space-y-1">
          {nav.map(({ to, end, label, Icon }) => (
            <NavLink key={to} to={to} end={end}
              className={({ isActive }) => `flex h-10 items-center gap-3 rounded-lg px-3 font-medium transition-colors focus-visible:outline-white ${isActive ? 'bg-white/14 text-white' : 'text-white/70 hover:bg-white/8 hover:text-white'}`}>
              <Icon className="size-4" aria-hidden /> {label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto border-t border-white/15 pt-4">
          <p className="truncate px-3 font-semibold">{me.full_name}</p>
          <p className="px-3 text-xs text-white/70">{subtitle}</p>
          <button type="button" onClick={logout} className="mt-3 flex h-10 w-full items-center gap-3 rounded-lg px-3 font-medium text-white/70 hover:bg-white/8 hover:text-white focus-visible:outline-white">
            <LogOut className="size-4" aria-hidden /> Keluar
          </button>
        </div>
      </aside>

      <header className="sticky top-0 z-20 flex h-14 items-center justify-between bg-navy px-4 text-white lg:hidden">
        <Logo />
        <button type="button" onClick={logout} aria-label="Keluar" className="-mr-2 flex size-11 items-center justify-center rounded-lg text-white/80 focus-visible:outline-white">
          <LogOut className="size-4.5" aria-hidden />
        </button>
      </header>

      <main className="mx-auto w-full max-w-6xl min-w-0 px-4 pt-5 pb-28 sm:px-6 lg:px-8 lg:pt-8 lg:pb-12">
        <Outlet />
      </main>

      <nav aria-label="Menu utama" className="fixed inset-x-0 bottom-0 z-20 flex border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
        {nav.map(({ to, end, short, Icon }) => (
          <NavLink key={to} to={to} end={end}
            className={({ isActive }) => `flex h-16 min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-semibold ${isActive ? 'text-brand' : 'text-muted'}`}>
            <Icon className="size-5" aria-hidden /> {short}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
