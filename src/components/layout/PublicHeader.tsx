import { Link } from 'react-router-dom'
import { useSession } from '../../hooks/useMe'

export default function PublicHeader() {
  const { data } = useSession()
  return (
    <header className="masthead">
      <div className="shell flex flex-wrap items-center justify-between gap-4 py-5">
        <Link to="/" className="wordmark" aria-label="JEEVERSE lobby">JEEVERSE</Link>
        <div className="flex gap-3">
          {data ? <Link to="/home" className="chip chip-pop">My quizzes</Link> : <><Link to="/" className="chip">Play</Link><Link to="/login" state={{ from: '/home' }} className="chip">Sign in</Link><Link to="/register" state={{ from: '/home' }} className="chip chip-pop">Join</Link></>}
        </div>
      </div>
    </header>
  )
}
