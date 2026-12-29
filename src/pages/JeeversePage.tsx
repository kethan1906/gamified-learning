import { Gamepad2, House } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useSession } from '../hooks/useMe'
import { TOPIC_GAMES } from '../../shared/games'
import Jeeverse from '../jeeverse'

const LINK = { fontSize: 15, minHeight: 44, padding: '0 20px' }

/** The game, tied to the account when there is one. Guests can play everything. */
export default function JeeversePage() {
  const session = useSession()
  const user = session.isPending ? undefined : session.data?.user ?? null
  return <Jeeverse user={user} signIn="/login" more={<Link to="/games" className="world" style={{ textDecoration: 'none', color: 'inherit' }}><small>Every subject</small><strong>{TOPIC_GAMES.length} topic games</strong><span className="dim">Orbits, circuits, cells, genes</span></Link>} links={<><Link to="/games" className="alt" style={LINK}><Gamepad2 size={18} aria-hidden />All games</Link><Link to={user ? '/home' : '/'} className="alt" style={LINK}><House size={18} aria-hidden />{user ? 'Dashboard' : 'Start page'}</Link></>} />
}
