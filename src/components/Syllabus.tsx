/** The syllabus as a line map: units are stations, topics are stops, and a yellow stop has a game you can play. */
import { useMemo, useState } from 'react'
import clsx from 'clsx'
import { Check, ChevronDown, Search } from 'lucide-react'
import { Link } from 'react-router-dom'
import { LIVE } from '../../shared/games'
import { classOf, EXAMS, SUBJECT_NAMES, unitsFor, type Exam, type SubjectId, type Unit } from '../../shared/syllabus'
import type { Learning } from '../../shared/types'

const Stop = ({ unit, topic, hidden, done }: { unit: Unit; topic: Unit['topics'][number]; hidden: string[]; done: boolean }) => {
  const game = LIVE[topic.id], live = game && !hidden.includes(game.id)
  return (
    <li className={clsx('stop', live && 'live')}>
      <div><Link to={`/topic/${topic.id}`} className="topic-link">{topic.name}</Link>{done && <span className="badge easy ml-2"><Check size={13} aria-hidden />Finished</span>}<p className="hint">Class {classOf(topic.id)}. {live ? game.tagline : `Game planned: ${topic.plan[0].toLowerCase()}${topic.plan.slice(1)}`}</p></div>
      {live ? <Link to={game.to} className="btn btn-small btn-pop" aria-label={`Play ${game.name}, ${topic.name}, ${unit.name}`}>Play {game.name}</Link> : <Link to={`/topic/${topic.id}`} className="btn btn-small" aria-label={`Study ${topic.name}`}>Study</Link>}
    </li>
  )
}

export default function Syllabus({ exam, onExam, subject, onSubject, learning }: { exam: Exam; onExam: (e: Exam) => void; subject: SubjectId; onSubject: (s: SubjectId) => void; learning?: Learning }) {
  const [text, setText] = useState(''), [open, setOpen] = useState<Set<string>>(new Set()), query = text.trim().toLowerCase(), hidden = learning?.hidden ?? [], finished = new Set(learning?.topics), [level, setLevel] = useState<number | null>(null)
  const units = useMemo(() => {
    if (!query) return unitsFor(exam, subject).map((unit) => ({ unit, topics: unit.topics.filter((t) => !level || classOf(t.id) === level) })).filter((u) => u.topics.length)
    const hit = (s: string) => query.split(/\s+/).every((w) => s.toLowerCase().includes(w))
    return unitsFor(exam).map((unit) => { const all = hit(`${unit.name} ${unit.branch ?? ''}`), topics = all ? unit.topics : unit.topics.filter((t) => hit(`${t.name} ${unit.name} ${LIVE[t.id]?.name ?? ''}`)); return { unit, topics } }).filter((u) => u.topics.length)
  }, [query, exam, subject, level])
  const mastery = new Map(learning?.units.map((u) => [u.id, u])), toggle = (id: string) => setOpen((s) => { const n = new Set(s); if (!n.delete(id)) n.add(id); return n })
  let branch = ''
  return (
    <section className={clsx('syllabus', query ? 'mixed' : subject)}>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex gap-2" role="group" aria-label="Exam">{(['jee', 'neet'] as const).map((e) => <button key={e} type="button" className="toggle" aria-pressed={exam === e} onClick={() => onExam(e)}>{EXAMS[e].name}</button>)}</div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Subject">{EXAMS[exam].subjects.map((s) => <button key={s} type="button" className={clsx('toggle subject', s)} aria-pressed={!query && subject === s} onClick={() => { setText(''); onSubject(s) }}>{SUBJECT_NAMES[s]}</button>)}</div>
        <div className="flex gap-2" role="group" aria-label="Class">{[11, 12].map((n) => <button key={n} type="button" className="toggle" aria-pressed={level === n} onClick={() => setLevel(level === n ? null : n)}>Class {n}</button>)}</div>
        <label className="search"><Search size={18} aria-hidden /><input type="search" placeholder="Search units, topics and games" aria-label="Search units, topics and games" value={text} onChange={(e) => setText(e.target.value)} /></label>
      </div>
      {units.length === 0 && <p className="empty mt-6">Nothing in the {EXAMS[exam].name} syllabus matches “{text}”. Try a shorter word.</p>}
      <ol className="line">
        {units.map(({ unit, topics }) => {
          const p = mastery.get(unit.id), live = topics.filter((t) => LIVE[t.id] && !hidden.includes(LIVE[t.id].id)).length, isOpen = Boolean(query) || open.has(unit.id), heading = unit.branch && unit.branch !== branch ? (branch = unit.branch) : null
          return (
            <li key={unit.id} className={clsx('station', unit.subject, live && 'has-game')}>
              {heading && !query && <h3 className="branch">{heading}</h3>}
              <div className="station-row">
                <span className="bead" aria-hidden>{unit.number}</span>
                <button type="button" className="station-name" aria-expanded={isOpen} onClick={() => toggle(unit.id)}><strong>{unit.name}</strong><span className="hint">{query && `${SUBJECT_NAMES[unit.subject]}. `}{topics.length} topic{topics.length === 1 ? '' : 's'}{live > 0 && `, ${live} with a game`}</span></button>
                {p && p.mastery !== null && <span className="tag tabular-nums" title="Mastery, from your latest answers and games">{p.mastery}%</span>}
                <Link to={`/learn/${unit.id}`} className="btn btn-small">Study</Link>
                <ChevronDown size={20} aria-hidden className={clsx('chev', isOpen && 'up')} />
              </div>
              {isOpen && <ul className="stops">{topics.map((t) => <Stop key={t.id} unit={unit} topic={t} hidden={hidden} done={finished.has(t.id)} />)}</ul>}
            </li>
          )
        })}
      </ol>
      <p className="hint mt-4">Units and topics follow the <a className="link" href={EXAMS[exam].url} target="_blank" rel="noreferrer">{EXAMS[exam].source}</a>.{exam === 'neet' ? ' NMC had not published a separate syllabus for 2027 on 28 December 2026.' : ' JEE Advanced has its own syllabus, which is not covered here.'}</p>
    </section>
  )
}
