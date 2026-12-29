import { useRef } from 'react'
import { Menu, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useSession } from '../../hooks/useMe'
import Logo from '../ui/Logo'
import ThemeButton from '../ui/ThemeButton'

const LINKS = [['/learn', 'Subjects'], ['/games', 'Games'], ['/missions', 'Driving and lab']] as const, HOME = { from: '/home' }
export default function PublicHeader() {
  const { data } = useSession(), menu = useRef<HTMLDialogElement>(null), close = () => menu.current?.close()
  return (
    <header className="topbar">
      <div className="shell flex items-center gap-2 py-3.5">
        <Link to="/" className="wordmark" aria-label="JEEVERSE start page"><Logo />JEEVERSE</Link>
        <nav aria-label="Main" className="ml-6 flex gap-1 max-md:hidden">{LINKS.map(([to, label]) => <Link key={to} to={to} className="nav-tab">{label}</Link>)}</nav>
        <span className="flex-1" /><span className="max-sm:hidden"><ThemeButton /></span>
        {data ? <Link to="/home" className="btn btn-small btn-primary">Dashboard</Link> : <><Link to="/login" state={HOME} className="nav-tab max-md:hidden">Sign in</Link><Link to="/register" state={HOME} className="btn btn-small btn-primary">Get started</Link></>}
        <button type="button" className="chip !w-10 justify-center !px-0 md:hidden" aria-label="Menu" onClick={() => menu.current?.showModal()}><Menu size={19} aria-hidden /></button>
      </div>
      <dialog ref={menu} className="sheet" aria-label="Menu" onClick={(e) => { if (e.target === e.currentTarget) close() }}>
        <div className="mb-2 flex items-center justify-between"><h2 className="panel-title">Menu</h2><span className="flex gap-2"><ThemeButton /><button type="button" className="chip !w-10 justify-center !px-0" aria-label="Close" onClick={close}><X size={18} /></button></span></div>
        <nav aria-label="Menu" className="grid gap-1" onClick={close}>{LINKS.map(([to, label]) => <Link key={to} to={to} className="nav-tab !text-[17px]">{label}</Link>)}{!data && <Link to="/login" state={HOME} className="nav-tab !text-[17px]">Sign in</Link>}</nav>
      </dialog>
    </header>
  )
}
