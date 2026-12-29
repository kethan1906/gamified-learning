import { Link } from 'react-router-dom'
import Logo from '../ui/Logo'

const COLUMNS: [string, [string, string][]][] = [
  ['Learn', [['Subjects', '/learn'], ['Topic games', '/games'], ['Driving and lab', '/missions'], ['DropZone', '/play/dropzone']]],
  ['With an account', [['Create an account', '/register'], ['Sign in', '/login'], ['Weekly cup', '/cup'], ['Classrooms', '/classrooms']]],
]
export default function Footer() {
  return (
    <footer className="border-t border-[var(--hair)] bg-surface">
      <div className="shell grid gap-9 py-11 sm:grid-cols-[2fr_1fr_1fr]">
        <div className="grid content-start gap-3"><span className="wordmark"><Logo />JEEVERSE</span><p className="soft max-w-[40ch]">3D games, practice and tests for JEE and NEET. JEEVERSE is an independent student project and is not connected with NTA or NMC.</p></div>
        {COLUMNS.map(([title, links]) => <nav key={title} aria-label={title} className="grid content-start gap-2"><h2 className="mb-1 text-[15px] font-bold">{title}</h2>{links.map(([label, to]) => <Link key={to} to={to} className="soft justify-self-start no-underline hover:underline">{label}</Link>)}</nav>)}
      </div>
      <div className="shell rule flex flex-wrap justify-between gap-3 py-5"><p className="hint">© 2026 M. Srinikethan</p><a className="hint" href="https://github.com/kethan1906/jeeverse" target="_blank" rel="noreferrer">Source on GitHub</a></div>
    </footer>
  )
}
