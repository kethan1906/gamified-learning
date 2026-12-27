import { Suspense, useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Flame, Gamepad2, House, LogOut, Menu, Rocket, Settings, Trophy, UserRound, X } from 'lucide-react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useMe, useSignOut } from '../../hooks/useMe'
import { Loading } from '../ui'
import NotificationBell from './NotificationBell'
import ThemeButton from './ThemeButton'

const NAV = [
  { to: '/', icon: Rocket, label: 'JEEVERSE' },
  { to: '/home', icon: House, label: 'Learn' },
  { to: '/games', icon: Gamepad2, label: 'Break games' },
  { to: '/leaderboard', icon: Trophy, label: 'Leaderboard' },
  { to: '/profile', icon: UserRound, label: 'Profile' },
  { to: '/settings', icon: Settings, label: 'Settings' },
]

export default function AppLayout() {
  const { stats } = useMe()
  const signOut = useSignOut()
  const { pathname } = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  useEffect(() => { setMenuOpen(false); window.scrollTo(0, 0) }, [pathname])

  const links = NAV.map(({ to, icon: Icon, label }) => (
    <NavLink key={to} to={to} className={({ isActive }) => `nav-tab max-md:rounded-lg ${isActive ? 'active' : ''}`}><Icon size={17} aria-hidden />{label}</NavLink>
  ))
  const exit = <button type="button" className="nav-tab" onClick={() => signOut.mutate()}><LogOut size={17} aria-hidden />Sign out</button>

  return (
    <>
      <header className="masthead">
        <div className="shell pt-4">
          <div className="flex items-center justify-between gap-3 pb-3">
            <Link to="/home" className="wordmark">BTR Bites</Link>
            <div className="flex items-center gap-2 sm:gap-3">
              <span className="chip !cursor-default max-sm:hidden" title="Days in a row with a finished quiz"><Flame size={15} aria-hidden />{stats.streak} day{stats.streak === 1 ? '' : 's'}</span>
              <span className="chip !cursor-default tabular-nums">{stats.xp} XP</span>
              <NotificationBell />
              <ThemeButton />
              <button type="button" className="chip md:hidden" aria-label="Menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X size={17} /> : <Menu size={17} />}</button>
            </div>
          </div>
          <nav aria-label="Main" className="hidden gap-1 md:flex">{links}<span className="flex-1" />{exit}</nav>
          {menuOpen && <nav aria-label="Main" className="grid grid-cols-2 gap-1 pb-3 md:hidden">{links}{exit}</nav>}
        </div>
      </header>
      <motion.main key={pathname} className="shell grid gap-6 pb-14 pt-7" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18 }}>
        <Suspense fallback={<Loading />}><Outlet /></Suspense>
      </motion.main>
    </>
  )
}
