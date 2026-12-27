import { BookOpenCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useSession } from '../hooks/useMe'
import Jeeverse from '../jeeverse'

/** The game, tied to the account when there is one. Guests can play everything. */
export default function JeeversePage() {
  const session = useSession()
  const user = session.isPending ? undefined : session.data?.user ?? null
  return <Jeeverse user={user} signIn="/login" links={<Link to={user ? '/home' : '/quizzes'} className="alt" style={{ fontSize: 15, minHeight: 44, padding: '0 20px' }}><BookOpenCheck size={18} aria-hidden />Quizzes</Link>} />
}
