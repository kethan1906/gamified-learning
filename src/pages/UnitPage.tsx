/** One unit of the syllabus: key ideas, formulas, games, practice, tests and doubts. */
import { useQuery } from '@tanstack/react-query'
import { Check } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { gamesOf, LIVE } from '../../shared/games/catalogue'
import { EXAMS, SUBJECT_NAMES, unitById } from '../../shared/syllabus'
import Doubts from '../components/Doubts'
import SubjectDiagram from '../components/ui/SubjectDiagram'
import { Button, Crumbs, Meter, PageHeader, Panel, QueryState, useTitle } from '../components/ui'
import { useStartPaper } from '../hooks/usePaper'
import { api } from '../lib/api'
import { cover } from '../topic/covers'

/** Only YouTube is embedded. Any other address opens in its own tab. */
const youtube = (url: string) => { try { const u = new URL(url); return u.hostname.endsWith('youtu.be') ? u.pathname.slice(1) : /(^|\.)youtube\.com$/.test(u.hostname) ? u.searchParams.get('v') : null } catch { return null } }

/** Units that one of the drawn diagrams belongs to. */
const DRAWN = ['kinematics', 'atom', 'cell', 'trig']

export default function UnitPage() {
  const { id = '' } = useParams(), unit = unitById.get(id), detail = useQuery({ queryKey: ['unit', id], queryFn: () => api.unit(id), enabled: Boolean(unit) }), start = useStartPaper(), learning = useQuery({ queryKey: ['learning'], queryFn: api.learning })
  useTitle(unit?.name ?? 'Chapter not found')
  if (!unit) return <PageHeader title="Chapter not found"><Link to="/learn" className="btn">All subjects</Link></PageHeader>
  const live = unit.topics.flatMap((t) => gamesOf(t.id).map((game) => ({ topic: t, game })))
  return (
    <>
      <Crumbs to={[['Subjects', '/learn'], [SUBJECT_NAMES[unit.subject], `/learn?subject=${unit.subject}`]]} />
      <header className={`unit-head ${unit.subject}`}><p>Chapter {unit.number}. In {unit.exams.map((e) => EXAMS[e].name).join(' and ')}.</p><h1>{unit.name}</h1></header>
      <QueryState query={detail}>
        {(d) => {
          const video = d.video && youtube(d.video)
          return (
            <div className={`grid items-start gap-6 lg:grid-cols-[7fr_5fr] ${unit.subject}`}>
              <div className="grid gap-6">
                {live.length > 0 && <section className="grid gap-4 sm:grid-cols-2">{live.map(({ topic, game }) => <Link key={topic.id + game.id} to={game.to} className={`tile ${unit.subject}`}><img src={cover(game.id)} alt="" width="640" height="360" /><span className="tile-text"><strong>{game.name}</strong><span>{topic.name}</span></span></Link>)}</section>}
                <Panel title="Topics"><ul className="grid">{unit.topics.map((t) => { const done = learning.data?.topics.includes(t.id); return <li key={t.id} className="rule grid grid-cols-[26px_minmax(0,1fr)] gap-x-3.5 gap-y-0.5 py-3.5 first:border-0 first:pt-0 last:pb-0"><span className={done ? 'state all' : 'state'}>{done && <Check size={15} strokeWidth={3} aria-label="Finished" />}</span><Link className="topic-link justify-self-start" to={`/topic/${t.id}`}>{t.name}</Link><p className="hint col-start-2">{gamesOf(t.id).length ? <>Playable as {gamesOf(t.id).map((g, i) => <span key={g.id}>{i > 0 && ' and '}<Link className="link" to={g.to}>{g.name}</Link></span>)}.</> : t.plan && !LIVE[t.id] ? `Game idea: ${t.plan[0].toLowerCase()}${t.plan.slice(1)}.` : 'Text and a check question.'}</p></li> })}</ul></Panel>
                {d.notes.length > 0 && <Panel title="Key ideas"><ol className="ideas">{d.notes.map((n) => <li key={n}>{n}</li>)}</ol></Panel>}
                {video && <Panel title="Video lesson"><iframe className="aspect-video w-full rounded-xl border-0" src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(video)}`} title={`${unit.name} video lesson`} allowFullScreen loading="lazy" /></Panel>}
                {d.video && !video && <p><a className="link" href={d.video} target="_blank" rel="noreferrer">Watch the video lesson</a></p>}
                <Panel title="Ask a doubt"><Doubts unit={id} /></Panel>
              </div>
              <div className="grid gap-6">
                <Panel title="Your mastery">
                  <p className="text-[36px] font-extrabold leading-none tracking-[-0.04em]">{d.progress.mastery === null ? 'Not started' : `${d.progress.mastery}%`}</p>
                  <div className="my-3"><Meter percent={d.progress.mastery ?? 0} label="Mastery" /></div>
                  <p className="hint">{d.progress.answers < 8 ? `Based on ${d.progress.answers} result${d.progress.answers === 1 ? '' : 's'}. It takes about eight before the figure settles.` : 'Based on your latest 20 answers and games in this chapter.'}</p>
                </Panel>
                <Panel title="Practise">
                  <div className="grid gap-3">
                    {d.questions > 0 ? <>
                    <Button variant="primary" busy={start.isPending} onClick={() => start.mutate({ kind: 'practice', unit: id })}>10 questions, explained as you go</Button>
                    <Button busy={start.isPending} onClick={() => start.mutate({ kind: 'unit', unit: id })}>Chapter test: 15 minutes, +4 and −1</Button>
                    </> : <p className="soft">Questions for this chapter are on their way.</p>}
                    {d.pyqs > 0 ? <Button busy={start.isPending} onClick={() => start.mutate({ kind: 'pyq', unit: id })}>Previous-year questions ({d.pyqs})</Button> : <p className="hint">No previous-year questions have been added for this chapter yet.</p>}
                    {d.chapter && <Link className="btn" to={`/quiz/${d.chapter}`}>Chapter quiz: 6 questions</Link>}
                  </div>
                </Panel>
                {d.formulas.length > 0 && <Panel title="Formulas"><ul className="grid gap-2">{d.formulas.map((x) => <li key={x} className="formula">{x}</li>)}</ul></Panel>}
                {DRAWN.includes(id) && <Panel><SubjectDiagram subjectId={unit.subject} /></Panel>}
              </div>
            </div>
          )
        }}
      </QueryState>
    </>
  )
}
