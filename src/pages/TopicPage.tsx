/** One topic: what to learn, the idea in two paragraphs, a question to check it, the game, and help. */
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import clsx from 'clsx'
import { Check, X } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { gameById, LIVE } from '../../shared/games'
import { BADGES } from '../../shared/progression'
import { classOf, SUBJECT_NAMES, topicById } from '../../shared/syllabus'
import type { TopicDetail } from '../../shared/types'
import Doubts from '../components/Doubts'
import { Button, PageHeader, Panel, QueryState } from '../components/ui'
import { useStartPaper } from '../hooks/usePaper'
import { api } from '../lib/api'
import { cover } from '../topic/covers'

function CheckQuestion({ t }: { t: TopicDetail }) {
  const client = useQueryClient(), [wrong, setWrong] = useState<number[]>([])
  const check = useMutation({ mutationFn: (choice: number) => api.checkTopic(t.id, choice), onError: (e) => toast.error(e.message), onSuccess: (r, choice) => {
    if (!r.right) return setWrong((w) => [...w, choice])
    if (r.xp) toast.success(`Right. +${r.xp} XP`)
    for (const b of r.newBadges) toast.success(`New badge: ${BADGES.find((x) => x.id === b)?.name}`)
    for (const k of ['topic', 'learning', 'me', 'dashboard', 'assignments', 'leaderboard', 'unit']) void client.invalidateQueries({ queryKey: [k] })
  } })
  return (
    <Panel title="Check yourself">
      <p className="mb-4 text-[19px] font-semibold">{t.question}</p>
      <div className="grid gap-2.5">{t.options.map((o, i) => { const right = t.answer === i, no = wrong.includes(i); return <button key={o} type="button" className={clsx('option', right && 'right', no && 'wrong')} disabled={t.done || no || check.isPending} onClick={() => check.mutate(i)}><span className="key" aria-hidden>{right ? <Check size={18} /> : no ? <X size={18} /> : 'ABCD'[i]}</span>{o}</button> })}</div>
      <div aria-live="polite">{t.done ? <p className="explain mt-4">{t.why}</p> : wrong.length > 0 && <p className="mt-4">Not that one. Read the text again and try another.</p>}</div>
    </Panel>
  )
}

export default function TopicPage() {
  const { id = '' } = useParams(), found = topicById.get(id), topic = useQuery({ queryKey: ['topic', id], queryFn: () => api.topic(id), enabled: Boolean(found) }), learning = useQuery({ queryKey: ['learning'], queryFn: api.learning }), start = useStartPaper()
  if (!found) return <PageHeader title="Topic not found"><Link to="/learn" className="btn">Back to the syllabus</Link></PageHeader>
  const { unit, topic: t } = found, place = unit.topics.indexOf(t), before = unit.topics[place - 1], after = unit.topics[place + 1], live = LIVE[id], game = live && !learning.data?.hidden.includes(live.id) ? live : null, levels = game?.topicGame ? gameById.get(game.id)!.levels : [], done = learning.data?.games.find((g) => g.game === game?.id)?.levels ?? {}, solved = levels.filter((l) => done[l.id]?.solved).length
  return (
    <>
      <nav className="flex flex-wrap gap-2" aria-label="Where you are"><Link to="/learn" className="link">Syllabus</Link><span aria-hidden>/</span><Link to={`/learn/${unit.id}`} className="link">{unit.name}</Link></nav>
      <header className={`unit-head ${unit.subject}`}><p>{SUBJECT_NAMES[unit.subject]}, class {classOf(id)}. Topic {place + 1} of {unit.topics.length}.</p><h1>{t.name}</h1></header>
      <QueryState query={topic}>{(d) => (
        <div className="grid items-start gap-6 lg:grid-cols-[7fr_5fr]">
          <div className="grid gap-6">
            <Panel title="The idea">{d.text.map((p) => <p key={p} className="mb-4 max-w-[68ch] text-[18px] leading-relaxed last:mb-0">{p}</p>)}</Panel>
            <CheckQuestion key={id} t={d} />
            <Panel title="Ask a doubt"><Doubts key={id} topic={id} /></Panel>
          </div>
          <div className="grid gap-6">
            {game ? <Link to={game.to} className={`tile ${unit.subject}`}><img src={cover(game.id)} alt="" width="640" height="400" /><span className="tile-text"><strong>{game.name}</strong><span>{levels.length ? `${solved} of ${levels.length} levels solved` : game.tagline}</span></span></Link> : <Panel title="Game"><p className="soft">There is no game for this topic yet. The idea for it: {t.plan[0].toLowerCase()}{t.plan.slice(1)}.</p></Panel>}
            <Panel title="After this you can"><ul className="grid gap-2">{d.goals.map((g) => <li key={g} className="flex gap-2.5"><Check size={20} className="mt-0.5 shrink-0" aria-hidden />{g}</li>)}</ul>{d.done && <p className="mt-4"><span className="badge easy"><Check size={14} aria-hidden />Topic finished</span></p>}</Panel>
            <Panel title="Practise"><p className="soft mb-3">Questions are drawn from the whole unit.</p><Button variant="primary" busy={start.isPending} onClick={() => start.mutate({ kind: 'practice', unit: unit.id })}>10 questions on {unit.name.toLowerCase()}</Button></Panel>
          </div>
        </div>
      )}</QueryState>
      <nav className="flex flex-wrap justify-between gap-3" aria-label="Other topics">{before ? <Link className="btn" to={`/topic/${before.id}`}>Back: {before.name}</Link> : <span />}{after ? <Link className="btn btn-primary" to={`/topic/${after.id}`}>Next: {after.name}</Link> : <Link className="btn btn-primary" to={`/learn/${unit.id}`}>To the unit</Link>}</nav>
    </>
  )
}
