import { Link } from 'react-router-dom'
import { useSession } from '../../hooks/useMe'
import ThemeButton from './ThemeButton'

export default function PublicHeader() {
  const { data } = useSession()
  return (
    <header className="masthead">
      <div className="shell flex flex-wrap items-center justify-between gap-4 py-5">
        <Link to="/quizzes" className="wordmark">BTR Bites</Link>
        <div className="flex gap-3">
          <ThemeButton />
          {data ? <Link to="/home" className="chip chip-pop">Keep learning</Link> : <><Link to="/login" className="chip">Sign in</Link><Link to="/register" className="chip chip-pop">Join</Link></>}
        </div>
      </div>
    </header>
  )
}
