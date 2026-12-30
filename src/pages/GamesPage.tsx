/** The library of games, by subject and in the order of the syllabus. Open to guests. */
import { useState } from 'react'
import clsx from 'clsx'
import { Coffee, Search, SearchX, Swords } from 'lucide-react'
import { Link } from 'react-router-dom'
import { content } from '../../shared/content'
import { categoryOf, gamesOf } from '../../shared/games/catalogue'
import { EXAMS, SUBJECT_NAMES, unitsFor } from '../../shared/syllabus'
import { Empty, ExamSwitch, PageHeader, Segments } from '../components/ui'
import { useGames } from '../hooks/useGames'
import { useStudy } from '../hooks/useStudy'
import { pips, progressOf } from '../lib/progress'
import { cover } from '../topic/covers'

const OTHER = [{ to: '/multiplayer', icon: Swords, name: 'Play with friends', text: 'Live matches by code or by rating.' }, { to: '/break', icon: Coffee, name: 'Take a break', text: 'Tic-tac-toe, a reaction test and sudoku.' }]
export default function GamesPage() {
  const s = useStudy(), [text, setText] = useState(''), [category, setCategory] = useState(0), query = text.trim().toLowerCase(), read = progressOf(useGames(s.learning), s.learning)
  // One tile per game, also when a game teaches several topics.
  const all = unitsFor(s.exam, query ? undefined : s.subject).flatMap((unit) => unit.topics.flatMap((topic) => gamesOf(topic.id).map((game) => ({ unit, topic, p: read(topic.id, game), g: game })))).filter(({ unit, topic, g, p }) => p.game && (!category || categoryOf(g.id) === category) && (!query || `${g.name} ${topic.name} ${unit.name}`.toLowerCase().includes(query)))
  const games = [...new Map([...all].reverse().map((x) => [x.g.id, x])).values()].reverse()
  // Only categories with a game in them can be chosen.
  const categories = content().categories.filter((c) => content().games.some((g) => g.category === c.id && !g.hidden))
  return (
    <>
      <PageHeader title="Games" intro="Each game is built around one idea from the syllabus. Work it out, play it, and see why it happened."><ExamSwitch exam={s.exam} onChange={s.setExam} /></PageHeader>
      <div className="flex flex-wrap items-center gap-3">
        <Segments label="Subject" value={query ? ('' as never) : s.subject} options={EXAMS[s.exam].subjects.map((x) => [x, SUBJECT_NAMES[x]] as const)} onChange={(x) => { setText(''); s.setSubject(x) }} />
        <label className="search"><Search size={18} aria-hidden /><input type="search" placeholder="Search games" aria-label="Search games" value={text} onChange={(e) => setText(e.target.value)} /></label>
        {categories.length > 0 && <select className="input !w-auto" aria-label="Category" value={category} onChange={(e) => setCategory(Number(e.target.value))}><option value={0}>All categories</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>}
      </div>
      {games.length === 0 ? <Empty icon={SearchX} title="No game matches"><p>{category ? 'Choose another subject or category.' : 'Try the name of a topic, such as “lens” or “buffer”.'}</p></Empty> : (
        <section aria-label={query ? 'Search results' : `${SUBJECT_NAMES[s.subject]} games`} className="tiles">
          {games.map(({ unit, topic, g, p }) => <Link key={g.id} to={g.to} className={clsx('tile', unit.subject)}><img src={cover(g.id)} alt="" loading="lazy" width="640" height="360" /><span className="tile-text"><strong>{g.name}</strong><span>{topic.name}</span><span className="mt-2 flex items-center gap-3"><span className="pips flex-1" aria-hidden>{pips(p.levels, p.solved).map((on, i) => <i key={i} className={on ? 'on' : ''} />)}</span><span className="hint tabular-nums">{p.solved}/{p.levels}<span className="sr-only"> levels solved</span></span></span></span></Link>)}
        </section>
      )}
      <section className="grid gap-4" aria-label="Other ways to play"><h2 className="panel-title mt-2">Other ways to play</h2><ul className="grid gap-4 md:grid-cols-2">{OTHER.map(({ to, icon: Icon, name, text: about }) => <li key={to}><Link to={to} className="mini-next mixed !p-4"><span className="mark"><Icon size={22} aria-hidden /></span><span><strong>{name}</strong><span>{about}</span></span></Link></li>)}</ul></section>
    </>
  )
}
