/** Learn Through Games: exam, subject, unit, topic, game. Open to guests. */
import { Link } from 'react-router-dom'
import { gameById, LIVE } from '../../shared/games'
import { SUBJECT_NAMES, topicById } from '../../shared/syllabus'
import Syllabus from '../components/Syllabus'
import { PageHeader } from '../components/ui'
import { useStudy } from '../hooks/useStudy'
import { useStore } from '../jeeverse/core/store'
import { cover } from '../topic/covers'
import { guest, guestGames } from '../topic/progress'

export default function GamesPage() {
  const s = useStudy(), local = useStore(guest).best, done = s.user ? s.learning?.games : guestGames(local), hidden = s.learning?.hidden ?? []
  // One tile per game, also when a game teaches several topics.
  const games = [...new Map(Object.entries(LIVE).filter(([topic, g]) => { const { unit } = topicById.get(topic)!; return unit.subject === s.subject && unit.exams.includes(s.exam) && !hidden.includes(g.id) }).map(([topic, g]) => [g.id, { topic, g }])).values()]
  return (
    <>
      <PageHeader title="Learn through games" intro="Every game is built around one idea from the syllabus. Work it out, play it, and see why it happened."><Link to="/multiplayer" className="btn btn-primary">Play with friends</Link></PageHeader>
      {!hidden.includes('dropzone') && <Link to="/play/dropzone" className="banner"><img src={cover('dropzone')} alt="" width="1200" height="560" /><span><strong>DropZone</strong><span>Jump over the island, land on the ring, take the recoil, outrun the storm. Alone or against your class.</span></span></Link>}
      <section aria-label={`${SUBJECT_NAMES[s.subject]} games`} className="tiles">
        {games.map(({ topic, g }) => {
          const total = gameById.get(g.id)?.levels.length, solved = Object.values(done?.find((d) => d.game === g.id)?.levels ?? {}).filter((l) => l.solved).length
          return <Link key={g.id} to={g.to} className={`tile ${s.subject}`}><img src={cover(g.id)} alt="" loading="lazy" width="640" height="400" /><span className="tile-text"><strong>{g.name}</strong><span>{topicById.get(topic)!.topic.name}</span>{total && <span className="pips" aria-label={`${solved} of ${total} levels solved`}>{Array.from({ length: total }, (_, i) => <i key={i} className={i < solved ? 'on' : ''} />)}</span>}</span></Link>
        })}
      </section>
      <Syllabus exam={s.exam} onExam={s.setExam} subject={s.subject} onSubject={s.setSubject} learning={s.learning} />
    </>
  )
}
