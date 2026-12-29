import { Suspense, useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { BookOpen, ClipboardList, Flame, Gamepad2, House, LogOut, Menu, RotateCcw, School, Settings, Shield, Trophy, UserRound, Users, X } from 'lucide-react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useMe, useSignOut } from '../../hooks/useMe'
import { Loading } from '../ui'
import NotificationBell from './NotificationBell'

const NAV = [
  { to: '/home', icon: House, label: 'Home' },
  { to: '/games', icon: Gamepad2, label: 'Games' },
  { to: '/multiplayer', icon: Users, label: 'Multiplayer' },
  { to: '/learn', icon: BookOpen, label: 'Syllabus' },
  { to: '/classrooms', icon: School, label: 'Classrooms' },
  { to: '/tests', icon: ClipboardList, label: 'Tests' },
  { to: '/revise', icon: RotateCcw, label: 'Revise' },
  { to: '/leaderboard', icon: Trophy, label: 'Leaderboard' },
]
const ACCOUNT = [{ to: '/profile', icon: UserRound, label: 'Profile' }, { to: '/settings', icon: Settings, label: 'Settings' }]

export default function AppLayout() {
  const { user, stats } = useMe()
  const signOut = useSignOut()
  const { pathname } = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  useEffect(() => { setMenuOpen(false); window.scrollTo(0, 0) }, [pathname])

  /** On a wide screen the account links are icons, so that everything stays on one line. */
  const link = ({ to, icon: Icon, label }: (typeof NAV)[number], small = false) => (
    <NavLink key={to} to={to} title={small ? label : undefined} className={({ isActive }) => `nav-tab max-md:rounded-lg ${isActive ? 'active' : ''}`}><Icon size={small ? 20 : 17} aria-hidden /><span className={small ? 'md:sr-only' : ''}>{label}</span></NavLink>
  )
  const links = NAV.map((n) => link(n)), account = [...ACCOUNT, ...(user.role === 'admin' ? [{ to: '/admin', icon: Shield, label: 'Admin' }] : [])].map((n) => link(n, true))
  const exit = <button type="button" className="nav-tab" title="Sign out" onClick={() => signOut.mutate()}><LogOut size={20} aria-hidden /><span className="md:sr-only">Sign out</span></button>

  return (
    <>
      <header className="masthead">
        <div className="shell pt-4">
          <div className="flex items-center justify-between gap-3 pb-3">
            <Link to="/" className="wordmark" aria-label="JEEVERSE garage and lab">JEEVERSE</Link>
            <div className="flex items-center gap-2 sm:gap-3">
              <span className="chip !cursor-default max-sm:hidden" title="Days in a row with some study"><Flame size={15} aria-hidden />{stats.streak} day{stats.streak === 1 ? '' : 's'}</span>
              <span className="chip !cursor-default tabular-nums">{stats.xp} XP</span>
              <NotificationBell />
              <button type="button" className="chip md:hidden" aria-label="Menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X size={17} /> : <Menu size={17} />}</button>
            </div>
          </div>
          <nav aria-label="Main" className="hidden flex-wrap gap-x-1 md:flex">{links}<span className="flex-1" />{account}{exit}</nav>
          {menuOpen && <nav aria-label="Main" className="grid grid-cols-2 gap-1 pb-3 md:hidden">{links}{account}{exit}</nav>}
        </div>
      </header>
      <motion.main key={pathname} className="shell grid gap-6 pb-14 pt-7" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18 }}>
        <Suspense fallback={<Loading />}><Outlet /></Suspense>
      </motion.main>
    </>
  )
}
