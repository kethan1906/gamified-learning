/** One unit of the syllabus: key ideas, formulas, games, practice, tests and doubts. */
import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { LIVE } from '../../shared/games'
import { EXAMS, SUBJECT_NAMES, unitById } from '../../shared/syllabus'
import Doubts from '../components/Doubts'
import SubjectDiagram from '../components/ui/SubjectDiagram'
import { Button, Meter, PageHeader, Panel, QueryState } from '../components/ui'
import { useStartPaper } from '../hooks/usePaper'
import { api } from '../lib/api'
import { cover } from '../topic/covers'

/** Only YouTube is embedded. Any other address opens in its own tab. */
const youtube = (url: string) => { try { const u = new URL(url); return u.hostname.endsWith('youtu.be') ? u.pathname.slice(1) : /(^|\.)youtube\.com$/.test(u.hostname) ? u.searchParams.get('v') : null } catch { return null } }

/** Units that one of the drawn diagrams belongs to. */
const DRAWN = ['kinematics', 'atom', 'cell', 'trig']

export default function UnitPage() {
  const { id = '' } = useParams(), unit = unitById.get(id), detail = useQuery({ queryKey: ['unit', id], queryFn: () => api.unit(id), enabled: Boolean(unit) }), start = useStartPaper(), learning = useQuery({ queryKey: ['learning'], queryFn: api.learning })
  if (!unit) return <PageHeader title="Unit not found"><Link to="/learn" className="btn">Back to the syllabus</Link></PageHeader>
  const live = unit.topics.flatMap((t) => (LIVE[t.id] ? [{ topic: t, game: LIVE[t.id] }] : []))
  return (
    <>
      <Link to="/learn" className="link justify-self-start">Syllabus</Link>
      <header className={`unit-head ${unit.subject}`}><p>{SUBJECT_NAMES[unit.subject]}, unit {unit.number}. In {unit.exams.map((e) => EXAMS[e].name).join(' and ')}.</p><h1>{unit.name}</h1></header>
      <QueryState query={detail}>
        {(d) => {
          const video = d.video && youtube(d.video)
          return (
            <div className="grid items-start gap-6 lg:grid-cols-[7fr_5fr]">
              <div className="grid gap-6">
                {live.length > 0 && <section className={live.length > 1 ? 'grid gap-4 sm:grid-cols-2' : ''}>{live.map(({ topic, game }) => <Link key={topic.id} to={game.to} className={`tile ${unit.subject}`}><img src={cover(game.id)} alt="" width="640" height="400" /><span className="tile-text"><strong>{game.name}</strong><span>{topic.name}</span></span></Link>)}</section>}
                <Panel title="Key ideas"><ol className="ideas">{d.notes.map((n) => <li key={n}>{n}</li>)}</ol></Panel>
                {video && <Panel title="Video lesson"><iframe className="aspect-video w-full rounded-xl border-0" src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(video)}`} title={`${unit.name} video lesson`} allowFullScreen loading="lazy" /></Panel>}
                {d.video && !video && <p><a className="link" href={d.video} target="_blank" rel="noreferrer">Watch the video lesson</a></p>}
                <Panel title="Ask a doubt"><Doubts unit={id} /></Panel>
              </div>
              <div className="grid gap-6">
                <Panel title="Your mastery">
                  <p className="font-display text-[44px] font-extrabold leading-none tracking-[-0.05em]">{d.progress.mastery === null ? 'Not started' : `${d.progress.mastery}%`}</p>
                  <div className="my-3"><Meter percent={d.progress.mastery ?? 0} label="Mastery" /></div>
                  <p className="hint">{d.progress.answers < 8 ? `Based on ${d.progress.answers} result${d.progress.answers === 1 ? '' : 's'}. It takes about eight before the figure settles.` : 'Based on your latest 20 answers and games in this unit.'}</p>
                </Panel>
                <Panel title="Practise">
                  <div className="grid gap-3">
                    <Button variant="primary" busy={start.isPending} onClick={() => start.mutate({ kind: 'practice', unit: id })}>10 questions, explained as you go</Button>
                    <Button busy={start.isPending} onClick={() => start.mutate({ kind: 'unit', unit: id })}>Unit test: 15 minutes, +4 and −1</Button>
                    {d.pyqs > 0 ? <Button busy={start.isPending} onClick={() => start.mutate({ kind: 'pyq', unit: id })}>Previous-year questions ({d.pyqs})</Button> : <p className="hint">No previous-year questions have been added for this unit yet.</p>}
                    {d.chapter && <Link className="btn" to={`/quiz/${d.chapter}`}>Chapter quiz: 6 questions</Link>}
                  </div>
                </Panel>
                {d.formulas.length > 0 && <Panel title="Formulas"><ul className="grid gap-2">{d.formulas.map((x) => <li key={x} className="formula">{x}</li>)}</ul></Panel>}
                {DRAWN.includes(id) && <Panel><SubjectDiagram subjectId={unit.subject} /></Panel>}
                <Panel title="Topics in this unit"><ul className="grid gap-3">{unit.topics.map((t) => <li key={t.id}><Link className="link" to={`/topic/${t.id}`}>{t.name}</Link>{learning.data?.topics.includes(t.id) && <span className="badge easy ml-2">Finished</span>}<p className="hint">{LIVE[t.id] ? <>Playable as <Link className="link" to={LIVE[t.id].to}>{LIVE[t.id].name}</Link></> : `Game planned, not built yet: ${t.plan[0].toLowerCase()}${t.plan.slice(1)}`}</p></li>)}</ul></Panel>
              </div>
            </div>
          )
        }}
      </QueryState>
    </>
  )
}
