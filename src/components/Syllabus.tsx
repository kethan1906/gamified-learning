/** The syllabus: subjects, chapters that open, and topics with their real progress. */
import { useMemo, useState } from 'react'
import clsx from 'clsx'
import { Check, ChevronDown, Search, SearchX } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { gamesOf, MORE } from '../../shared/games/catalogue'
import { classOf, EXAMS, SUBJECT_NAMES, unitsFor, type Exam, type SubjectId, type Unit } from '../../shared/syllabus'
import type { GameProgress, Learning } from '../../shared/types'
import { HARD, pips, progressOf, type Status, type TopicProgress } from '../lib/progress'
import { Button, Empty, Meter, Ring, Segments, SubjectMark } from './ui'

const STATUS: Record<Status, string> = { new: 'Not started', started: 'In progress', finished: 'Finished' }

function TopicRow({ unit, topic, p }: { unit: Unit; topic: Unit['topics'][number]; p: TopicProgress }) {
  const { game, solved, levels, next, open, status } = p, action = !game ? 'Study' : !solved ? 'Start' : open ? 'Continue' : 'Play again'
  return (
    <li className="topic">
      <span className={clsx('state', status === 'finished' ? 'all' : solved > 0 && 'some')} style={{ '--share': `${levels ? solved / levels * 100 : 0}%` } as React.CSSProperties} title={STATUS[status]}>{status === 'finished' && <Check size={15} strokeWidth={3} aria-hidden />}<span className="sr-only">{STATUS[status]}</span></span>
      <div className="grid gap-1.5">
        <Link to={`/topic/${topic.id}`} className="topic-link justify-self-start">{topic.name}</Link>
        <p className="hint">{game ? <><b className="font-semibold text-ink">{game.name}.</b> {game.tagline}</> : `Notes and a check question. A game is planned: ${topic.plan[0].toLowerCase()}${topic.plan.slice(1)}`}</p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5"><span className="badge">Class {classOf(topic.id)}</span>{next && <span className={clsx('badge', HARD[next].badge)}>{solved ? 'Next' : 'Starts'}: {HARD[next].name.toLowerCase()}</span>}{levels > 0 && <span className="flex items-center gap-2"><span className="pips w-28" aria-hidden>{pips(levels, solved).map((on, i) => <i key={i} className={on ? 'on' : ''} />)}</span><span className="hint tabular-nums">{solved} of {levels} levels</span></span>}{game && MORE[topic.id]?.map((g) => <Link key={g.id} to={g.to} className="link hint">Also: {g.name}</Link>)}</div>
      </div>
      <Link to={p.to} className={clsx('btn btn-small', action !== 'Study' && action !== 'Play again' && 'btn-primary')} aria-label={`${action}: ${game ? `${game.name}, ` : ''}${topic.name}, ${unit.name}`}>{action}</Link>
    </li>
  )
}

interface Props { exam: Exam; subject: SubjectId; onSubject: (s: SubjectId) => void; learning?: Learning; games?: GameProgress[] }
export default function Syllabus({ exam, subject, onSubject, learning, games }: Props) {
  const [params] = useSearchParams(), asked = params.get('find') ?? '', [typed, setTyped] = useState<{ from: string; text: string }>({ from: asked, text: asked }), text = typed.from === asked ? typed.text : asked, setText = (t: string) => setTyped({ from: asked, text: t })
  const [open, setOpen] = useState<Record<string, boolean>>({}), [level, setLevel] = useState<'all' | '11' | '12'>('all'), [status, setStatus] = useState<Status | ''>(''), [hard, setHard] = useState('')
  const query = text.trim().toLowerCase(), read = useMemo(() => progressOf(games, learning), [games, learning]), mastery = new Map(learning?.units.map((u) => [u.id, u.mastery])), filtering = Boolean(query || status || hard || level !== 'all')
  const units = useMemo(() => {
    const hit = (s: string) => query.split(/\s+/).every((w) => s.toLowerCase().includes(w))
    return unitsFor(exam, query ? undefined : subject).map((unit) => ({ unit, topics: unit.topics.map((t) => ({ t, p: read(t.id) })).filter(({ t, p }) => (!query || hit(`${t.name} ${unit.name} ${unit.branch ?? ''} ${gamesOf(t.id).map((g) => g.name).join(' ')}`)) && (level === 'all' || classOf(t.id) === Number(level)) && (!status || p.status === status) && (!hard || String(p.next) === hard)) })).filter((u) => u.topics.length)
  }, [query, exam, subject, level, status, hard, read])
  const first = units.find((u) => u.topics.some(({ p }) => p.status !== 'finished'))?.unit.id, clear = () => { setText(''); setLevel('all'); setStatus(''); setHard('') }
  let branch = ''
  return (
    <>
      <ul className={clsx('grid gap-4', EXAMS[exam].subjects.length > 3 ? 'sm:grid-cols-2 xl:grid-cols-4' : 'sm:grid-cols-3')} aria-label="Subjects">{EXAMS[exam].subjects.map((s) => {
        const all = unitsFor(exam, s).flatMap((u) => u.topics), done = all.filter((t) => read(t.id).status === 'finished').length, begun = all.filter((t) => read(t.id).status === 'started').length
        return <li key={s}><button type="button" className={clsx('subject-card w-full', s)} aria-pressed={!query && subject === s} onClick={() => { setText(''); onSubject(s) }}><span className="flex items-center gap-3"><SubjectMark subject={s} /><span className="grid"><strong className="text-[19px] tracking-tight">{SUBJECT_NAMES[s]}</strong><span className="hint">{unitsFor(exam, s).length} chapters, {all.length} topics</span></span></span><span className="grid gap-1.5"><Meter percent={Math.round(done / all.length * 100)} label={`${SUBJECT_NAMES[s]} topics finished`} /><span className="hint tabular-nums">{learning ? `${done} of ${all.length} topics finished${begun ? `, ${begun} started` : ''}` : begun ? `${begun} topics started on this device` : 'Sign in to track finished topics'}</span></span></button></li>
      })}</ul>

      <section className={clsx('grid gap-5', query ? 'mixed' : subject)} aria-label="Chapters">
        <div className="flex flex-wrap items-center gap-3">
          <label className="search"><Search size={18} aria-hidden /><input type="search" placeholder="Search topics, chapters and games" aria-label="Search topics, chapters and games" value={text} onChange={(e) => setText(e.target.value)} /></label>
          <Segments label="Class" value={level} options={[['all', 'All'], ['11', 'Class 11'], ['12', 'Class 12']]} onChange={setLevel} />
          <select className="input !w-auto max-sm:flex-1" aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value as Status | '')}><option value="">Any status</option>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          <select className="input !w-auto max-sm:flex-1" aria-label="Difficulty of the next level" value={hard} onChange={(e) => setHard(e.target.value)}><option value="">Any difficulty</option>{Object.entries(HARD).map(([k, v]) => <option key={k} value={k}>Next level {v.name.toLowerCase()}</option>)}</select>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-[22px] font-bold tracking-tight">{query ? `Topics matching “${text.trim()}”` : SUBJECT_NAMES[subject]}</h2>{filtering && <button type="button" className="link" onClick={clear}>Clear filters</button>}</div>
        {units.length === 0 && <Empty icon={SearchX} title="No topic matches"><p>Try a shorter word, or take a filter away.</p><Button onClick={clear}>Clear filters</Button></Empty>}
        <ol className="grid gap-3">
          {units.map(({ unit, topics }) => {
            const done = topics.filter(({ p }) => p.status === 'finished').length, isOpen = open[unit.id] ?? (filtering || unit.id === first), heading = unit.branch && unit.branch !== branch ? (branch = unit.branch) : null, m = mastery.get(unit.id)
            return (
              <li key={unit.id} className={clsx('grid gap-3', unit.subject)}>
                {heading && !query && <h3 className="pt-3 text-[17px] font-bold">{heading}</h3>}
                <div className="chapter">
                  <div className="chapter-row"><Ring share={done / topics.length} label={`${done} of ${topics.length} topics finished`}><span className="text-[13px] font-bold tabular-nums">{unit.number}</span></Ring>
                    <button type="button" aria-expanded={isOpen} onClick={() => setOpen((o) => ({ ...o, [unit.id]: !isOpen }))}><strong className="text-[17.5px] leading-snug">{unit.name}</strong><span className="hint">{query && `${SUBJECT_NAMES[unit.subject]}. `}{topics.length} topic{topics.length === 1 ? '' : 's'}{learning && `, ${done} finished`}{m != null && `, mastery ${m}%`}</span></button>
                    <Link to={`/learn/${unit.id}`} className="btn btn-small max-sm:hidden" aria-label={`Chapter page of ${unit.name}`}>Chapter</Link><ChevronDown size={20} aria-hidden className={clsx('chev', isOpen && 'up')} /></div>
                  {isOpen && <ul className="topics">{topics.map(({ t, p }) => <TopicRow key={t.id} unit={unit} topic={t} p={p} />)}<li className="px-[18px] pb-4 sm:hidden"><Link to={`/learn/${unit.id}`} className="btn btn-small w-full">Chapter page: practice and tests</Link></li></ul>}
                </div>
              </li>
            )
          })}
        </ol>
        <p className="hint">Chapters and topics follow the <a className="link" href={EXAMS[exam].url} target="_blank" rel="noreferrer">{EXAMS[exam].source}</a>.{exam === 'neet' ? ' NMC had not published a separate syllabus for 2027 on 28 December 2026.' : ' JEE Advanced has its own syllabus, which is not covered here.'}</p>
      </section>
    </>
  )
}
