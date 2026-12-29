import { BookOpen } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { LIVE } from '../../shared/games/catalogue'
import type { GameKey } from '../../shared/jeeverse'
import { SUBJECT_NAMES, topicById } from '../../shared/syllabus'
import { useSession } from '../hooks/useMe'
import Jeeverse from '../jeeverse'
import '../topic/topic.css'

/** A driving, river or laboratory game, opened like every other game of its chapter. */
export default function DrivenPage({ game }: { game: GameKey }) {
  const session = useSession(), navigate = useNavigate(), user = session.isPending ? undefined : session.data?.user ?? null
  const { unit, topic } = topicById.get(Object.entries(LIVE).find(([, g]) => g.id === game)![0])!
  return <Jeeverse user={user} signIn="/login" only={{ game, about: `${SUBJECT_NAMES[unit.subject]}: ${game === 'lab' ? unit.name : topic.name}`, onBack: () => (history.length > 1 ? navigate(-1) : navigate('/games')), link: <Link className="alt" to={`/learn/${unit.id}`}><BookOpen size={18} aria-hidden />{unit.name}</Link> }} />
}
