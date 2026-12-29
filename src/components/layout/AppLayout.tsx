/** The frame of every signed-in page: a sidebar on wide screens, a tab bar and a menu on small ones. */
import { Suspense, useEffect, useRef, useState } from 'react'
import * as Popover from '@radix-ui/react-popover'
import clsx from 'clsx'
import { motion } from 'framer-motion'
import { Flame, LogOut, Menu, Search, Settings, Shield, UserRound, X, Zap } from 'lucide-react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { levelFor } from '../../../shared/progression'
import { useMe, useSignOut } from '../../hooks/useMe'
import { Loading } from '../ui'
import Avatar from '../ui/Avatar'
import Logo from '../ui/Logo'
import ThemeButton from '../ui/ThemeButton'
import { ASK, GAMES, HOME, isAt, NAV, SUBJECTS, type Place } from './nav'
import NotificationBell from './NotificationBell'

const Tab = ({ place, path }: { place: Place; path: string }) => { const here = isAt(place, path), Icon = place.icon; return <Link to={place.to} className={clsx('nav-tab', here && 'active')} aria-current={here ? 'page' : undefined}><Icon size={19} aria-hidden />{place.label}</Link> }
const Groups = ({ path }: { path: string }) => NAV.map((g, i) => <div key={i} className="nav-group">{g.title && <h2>{g.title}</h2>}{g.places.map((p) => <Tab key={p.to} place={p} path={path} />)}</div>)

/** Finds a topic from any page. */
function FindTopic() {
  const navigate = useNavigate(), [text, setText] = useState('')
  return <form role="search" className="max-w-[380px] flex-1 max-lg:hidden" onSubmit={(e) => { e.preventDefault(); if (text.trim()) navigate(`/learn?find=${encodeURIComponent(text.trim())}`); setText('') }}><label className="search !min-h-[42px]"><Search size={17} aria-hidden /><input type="search" placeholder="Find a topic or a game" aria-label="Find a topic or a game" value={text} onChange={(e) => setText(e.target.value)} /></label></form>
}

function Account() {
  const { user, stats } = useMe(), signOut = useSignOut()
  const links = [{ to: '/profile', icon: UserRound, label: 'Profile' }, { to: '/settings', icon: Settings, label: 'Settings' }, ...(user.role === 'admin' ? [{ to: '/admin', icon: Shield, label: 'Admin' }] : [])]
  return (
    <Popover.Root>
      <Popover.Trigger className="cursor-pointer rounded-full" aria-label={`Account of ${user.name}`}><Avatar value={user.avatar} size={40} /></Popover.Trigger>
      <Popover.Portal><Popover.Content sideOffset={10} align="end" collisionPadding={12} className="panel z-30 w-64 !p-2 !shadow-[var(--shadow-2)]">
        <div className="px-3 pb-3 pt-2"><strong className="block truncate">{user.name}</strong><span className="hint">Level {levelFor(stats.xp).level}, {levelFor(stats.xp).name}</span></div>
        <div className="rule grid gap-0.5 pt-2">{links.map(({ to, icon: Icon, label }) => <Popover.Close key={to} asChild><Link to={to} className="nav-tab"><Icon size={18} aria-hidden />{label}</Link></Popover.Close>)}<button type="button" className="nav-tab" onClick={() => signOut.mutate()}><LogOut size={18} aria-hidden />Sign out</button></div>
      </Popover.Content></Popover.Portal>
    </Popover.Root>
  )
}

export default function AppLayout() {
  const { stats } = useMe(), { pathname } = useLocation(), menu = useRef<HTMLDialogElement>(null), [stuck, setStuck] = useState(false)
  useEffect(() => { menu.current?.close(); window.scrollTo(0, 0) }, [pathname])
  useEffect(() => { const f = () => setStuck(scrollY > 6); f(); addEventListener('scroll', f, { passive: true }); return () => removeEventListener('scroll', f) }, [])
  const tabs = [HOME, SUBJECTS, GAMES, ASK]
  return (
    <div className="app">
      <a href="#page" className="btn btn-primary fixed left-3 top-3 z-50 -translate-y-24 focus:translate-y-0">Skip to the page</a>
      <aside className="sidebar"><Link to="/home" className="wordmark" aria-label="JEEVERSE dashboard"><Logo />JEEVERSE</Link><nav aria-label="Main" className="grid gap-5"><Groups path={pathname} /></nav></aside>
      <div className="min-w-0">
        <header className={clsx('topbar', stuck && 'stuck')}>
          <div className="shell flex items-center gap-3 py-3">
            <Link to="/home" className="wordmark lg:hidden" aria-label="JEEVERSE dashboard"><Logo /><span className="max-[420px]:hidden">JEEVERSE</span></Link>
            <FindTopic /><span className="flex-1" />
            <span className="chip !cursor-default max-sm:hidden" title="Days in a row with some study"><Flame size={17} aria-hidden className="text-[#f2792b]" />{stats.streak} day{stats.streak === 1 ? '' : 's'}</span>
            <Link to="/profile" className="chip chip-pop tabular-nums" title="Your XP"><Zap size={16} aria-hidden fill="currentColor" />{stats.xp.toLocaleString()} XP</Link>
            <span className="max-sm:hidden"><ThemeButton /></span><NotificationBell /><Account />
          </div>
        </header>
        <motion.main id="page" key={pathname} className="shell content grid grid-cols-[minmax(0,1fr)] gap-6 pt-5" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.16 }}>
          <Suspense fallback={<Loading />}><Outlet /></Suspense>
        </motion.main>
      </div>
      <nav className="tabbar" aria-label="Main">
        {tabs.map((p) => { const Icon = p.icon, here = isAt(p, pathname); return <Link key={p.to} to={p.to} className={clsx(here && 'active')} aria-current={here ? 'page' : undefined}><Icon size={22} aria-hidden />{p === ASK ? 'Ask' : p === HOME ? 'Home' : p.label}</Link> })}
        <button type="button" onClick={() => menu.current?.showModal()} className={clsx(!tabs.some((p) => isAt(p, pathname)) && 'active')}><Menu size={22} aria-hidden />More</button>
      </nav>
      <dialog ref={menu} className="sheet" aria-label="All pages" onClick={(e) => { if (e.target === e.currentTarget) menu.current?.close() }}>
        <div className="mb-3 flex items-center justify-between"><h2 className="panel-title">All pages</h2><span className="flex gap-2"><ThemeButton /><button type="button" className="chip !w-10 justify-center !px-0" aria-label="Close" onClick={() => menu.current?.close()}><X size={18} /></button></span></div>
        <nav aria-label="All pages" className="grid grid-cols-2 items-start gap-x-3 gap-y-4"><Groups path={pathname} /></nav>
      </dialog>
    </div>
  )
}
