/** The library of games, by subject. Open to guests. */
import { useState } from 'react'
import clsx from 'clsx'
import { Coffee, Rocket, Search, SearchX, Swords } from 'lucide-react'
import { Link } from 'react-router-dom'
import { LIVE } from '../../shared/games'
import { EXAMS, SUBJECT_NAMES, topicById } from '../../shared/syllabus'
import { Empty, ExamSwitch, PageHeader, Segments } from '../components/ui'
import { useStudy } from '../hooks/useStudy'
import { useStore } from '../jeeverse/core/store'
import { pips, progressOf } from '../lib/progress'
import { cover } from '../topic/covers'
import { guest, guestGames } from '../topic/progress'

export default function GamesPage() {
  const s = useStudy(), local = useStore(guest).best, [text, setText] = useState(''), query = text.trim().toLowerCase(), hidden = s.learning?.hidden ?? [], read = progressOf(s.user ? s.learning?.games : guestGames(local), s.learning)
  // One tile per game, also when a game teaches several topics.
  const games = [...new Map(Object.entries(LIVE).filter(([topic, g]) => { const { unit, topic: t } = topicById.get(topic)!; return unit.exams.includes(s.exam) && !hidden.includes(g.id) && (query ? `${g.name} ${t.name} ${unit.name}`.toLowerCase().includes(query) : unit.subject === s.subject) }).map(([topic, g]) => [g.id, { topic, g }])).values()]
  const more = [{ to: '/missions', icon: Rocket, name: 'Driving, river and lab', text: 'Twelve missions in a car, a boat and a laboratory.' }, { to: '/multiplayer', icon: Swords, name: 'Play with friends', text: 'Live matches by code or by rating.' }, { to: '/break', icon: Coffee, name: 'Take a break', text: 'Tic-tac-toe, a reaction test and sudoku.' }]
  return (
    <>
      <PageHeader title="Games" intro="Each game is built around one idea from the syllabus. Work it out, play it, and see why it happened."><ExamSwitch exam={s.exam} onChange={s.setExam} /></PageHeader>
      {!hidden.includes('dropzone') && !query && <Link to="/play/dropzone" className="banner"><img src={cover('dropzone')} alt="" width="1200" height="560" /><span><strong>DropZone</strong><span>Jump over the island, land on the ring, take the recoil and outrun the storm. Alone or against your class.</span><span className="btn btn-small btn-pop mt-1">Play DropZone</span></span></Link>}
      <div className="flex flex-wrap items-center gap-3">
        <Segments label="Subject" value={query ? ('' as never) : s.subject} options={EXAMS[s.exam].subjects.map((x) => [x, SUBJECT_NAMES[x]] as const)} onChange={(x) => { setText(''); s.setSubject(x) }} />
        <label className="search"><Search size={18} aria-hidden /><input type="search" placeholder="Search games" aria-label="Search games" value={text} onChange={(e) => setText(e.target.value)} /></label>
      </div>
      {games.length === 0 ? <Empty icon={SearchX} title="No game matches"><p>Try the name of a topic, such as “lens” or “buffer”.</p></Empty> : (
        <section aria-label={query ? 'Search results' : `${SUBJECT_NAMES[s.subject]} games`} className="tiles">
          {games.map(({ topic, g }) => {
            const { unit, topic: t } = topicById.get(topic)!, p = read(topic)
            return <Link key={g.id} to={g.to} className={clsx('tile', unit.subject)}><img src={cover(g.id)} alt="" loading="lazy" width="640" height="360" /><span className="tile-text"><strong>{g.name}</strong><span>{t.name}</span>{g.topicGame ? <span className="mt-2 flex items-center gap-3"><span className="pips flex-1" aria-hidden>{pips(p.levels, p.solved).map((on, i) => <i key={i} className={on ? 'on' : ''} />)}</span><span className="hint tabular-nums">{p.solved}/{p.levels}<span className="sr-only"> levels solved</span></span></span> : <span className="mt-1.5">{p.levels} missions</span>}</span></Link>
          })}
        </section>
      )}
      <section className="grid gap-4" aria-label="Other ways to play"><h2 className="panel-title mt-2">Other ways to play</h2><ul className="grid gap-4 md:grid-cols-3">{more.map(({ to, icon: Icon, name, text: about }) => <li key={to}><Link to={to} className="mini-next mixed !p-4"><span className="mark"><Icon size={22} aria-hidden /></span><span><strong>{name}</strong><span>{about}</span></span></Link></li>)}</ul></section>
    </>
  )
}
