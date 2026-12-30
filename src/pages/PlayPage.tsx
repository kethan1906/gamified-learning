/** One topic game: the idea, the levels, and the way back to the syllabus. Guests can play; accounts keep their scores. */
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, BookOpen, Check, Lightbulb } from 'lucide-react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import '../jeeverse/ui/jeeverse.css'
import '../topic/topic.css'
import { gameHidden, levelOff } from '../../shared/content'
import { finalScore, gameById, HINT_COST, REVEAL_AFTER, type Level, type TopicGame } from '../../shared/games'
import { BADGES } from '../../shared/progression'
import { SUBJECT_NAMES, topicById } from '../../shared/syllabus'
import type { PlayState } from '../../shared/types'
import { Empty } from '../components/ui'
import { useSession } from '../hooks/useMe'
import { play as sound, wakeAudio } from '../jeeverse/core/audio'
import { useStore } from '../jeeverse/core/store'
import { api } from '../lib/api'
import { HARD } from '../lib/progress'
import { SUBJECT_COLORS } from '../topic/diorama'
import { guest, guestGames, recordGuest } from '../topic/progress'
import Workbench, { Backdrop, type Judged } from '../topic/Workbench'
import { GAMES as DRIVEN } from '../../shared/jeeverse'
import NotFoundPage from './NotFoundPage'

const Driven = lazy(() => import('./DrivenPage'))
const DropZone = lazy(() => import('../dropzone/Solo'))
const FRESH: PlayState = { id: 0, tries: 0, hints: 0, score: 0, solved: false }

function Play({ game, level, signedIn, onBack, onNext, levels }: { game: TopicGame; level: Level<unknown>; signedIn: boolean; onBack: () => void; onNext: (() => void) | null; levels: React.ReactNode }) {
  const client = useQueryClient(), [state, setState] = useState(FRESH), [hint, setHint] = useState(false), [take, setTake] = useState(0)
  const unit = topicById.get(game.topic)!.unit

  const judge = useCallback(async (move: number[]): Promise<Judged> => {
    if (!signedIn) {
      const full = game.judge(level.data, move), tries = state.tries + 1, score = Math.max(state.score, finalScore(full.score, tries, state.hints))
      setState({ ...state, tries, score, solved: full.solved }); recordGuest(level.id, score, full.solved)
      return { verdict: full.solved || tries >= REVEAL_AFTER ? full : { ...full, lines: [] }, note: full.solved ? <p className="dim">Score kept on this device: {score}. <Link className="link" to="/register">Make an account</Link> to earn XP.</p> : undefined }
    }
    const begun = state.id ? state : await api.startPlay(game.id, level.id), r = await api.move(begun.id, move)
    setState(r.play)
    if (r.verdict.solved) for (const key of ['me', 'learning', 'dashboard', 'unit', 'leaderboard', 'notifications', 'shop']) void client.invalidateQueries({ queryKey: [key] })
    return { verdict: r.verdict, note: r.verdict.solved ? <p>{r.play.score < r.verdict.score && <>Your score is <b>{r.play.score}</b> after {r.play.tries} {r.play.tries === 1 ? 'try' : 'tries'}{r.play.hints ? ' and a hint' : ''}. </>}{r.xp ? <b className="earned">+{r.xp} XP</b> : <b className="note">No new XP: your best score stands.</b>}{r.newBadges.map((id) => <b key={id} className="note"> New badge: {BADGES.find((b) => b.id === id)!.name}.</b>)}</p> : undefined }
  }, [client, game, level, signedIn, state])

  const askHint = async () => {
    setHint(true)
    if (signedIn) { const begun = state.id ? state : await api.startPlay(game.id, level.id); setState(await api.hint(begun.id)) } else setState({ ...state, hints: 1 })
  }
  const again = () => { setState(FRESH); setHint(false); setTake(take + 1) }
  const left = REVEAL_AFTER - state.tries
  return (
    <Workbench key={take} game={game} level={level} judge={judge} closed={state.solved}
      top={<><button type="button" className="icon" aria-label="About this game" onClick={onBack}><ArrowLeft size={20} /></button><h1>{game.name}<small>{SUBJECT_NAMES[unit.subject]}, {unit.name}</small></h1><span className="fill" />{levels}</>}
      head={levels}
      after={state.solved ? undefined : <>
        {state.tries > 0 && <p className="dim">{left > 0 ? `Tries before the solution is shown: ${left}. Later tries score less.` : 'The working is shown above. Follow it, then set the values yourself.'}</p>}
        {hint ? <p className="note">{level.hint}</p> : <button type="button" className="tab" style={{ justifySelf: 'start', padding: 0, display: 'flex', gap: 7, alignItems: 'center' }} onClick={() => void askHint()}><Lightbulb size={17} aria-hidden />Hint (costs {HINT_COST} points)</button>}
      </>}
      foot={state.solved ? <><div className="pair"><button type="button" className="alt" onClick={again}>Play again</button><Link className="alt" to={signedIn ? `/learn/${unit.id}` : `/register`}>{signedIn ? 'Practise questions' : 'Join free'}</Link></div>{onNext ? <button type="button" className="go" onClick={onNext}>Next level</button> : <Link className="go" to="/games">All games</Link>}</> : undefined}
    />
  )
}

export default function PlayPage() {
  const { id = '' } = useParams(), [params, setParams] = useSearchParams(), navigate = useNavigate(), whole = gameById.get(id)
  // Levels that an admin switched off are left out; the rules of the game stay the same.
  const game = useMemo(() => (whole && whole.levels.some((l) => levelOff(id, l.id)) ? { ...whole, levels: whole.levels.filter((l) => !levelOff(id, l.id)) } : whole), [whole, id])
  const session = useSession(), signedIn = Boolean(session.data), learning = useQuery({ queryKey: ['learning'], queryFn: api.learning, enabled: signedIn }), local = useStore(guest).best
  const levels = useMemo(() => (signedIn ? learning.data?.games : guestGames(local))?.find((g) => g.game === id)?.levels ?? {}, [signedIn, learning.data, local, id])
  const chosen = game?.levels.find((l) => l.id === params.get('level'))
  useEffect(() => { document.title = `${game?.name ?? DRIVEN.find((g) => g.id === id)?.name ?? 'No such game'} | JEEVERSE` }, [game, id])
  const driven = DRIVEN.find((g) => g.id === id)
  if (gameHidden(id) && (driven || game)) return <div className="shell grid min-h-dvh place-items-center"><Empty title="This game is switched off for now"><p>It will be back. There are many others to play.</p><Link to="/games" className="btn btn-primary mt-3">All games</Link></Empty></div>
  if (driven) return <Suspense fallback={null}><Driven key={id} game={driven.id} /></Suspense>
  if (!game) return <NotFoundPage />
  const { unit, topic } = topicById.get(game.topic)!
  if (game.action) return <div className="jv tg" style={{ '--night': SUBJECT_COLORS.physics } as React.CSSProperties}><Suspense fallback={null}><DropZone game={game} levels={levels} signedIn={signedIn} /></Suspense></div>
  const open = (l: Level<unknown>) => { wakeAudio(); sound('tap'); setParams({ level: l.id }) }
  const next = game.levels[game.levels.indexOf(chosen!) + 1], first = game.levels.find((l) => !levels[l.id]?.solved) ?? game.levels[0]
  const strip = <nav className="levels" aria-label="Levels">{game.levels.map((l, i) => <button key={l.id} type="button" className={levels[l.id]?.solved ? 'solved' : ''} aria-current={l === chosen ? 'step' : undefined} aria-label={`Level ${i + 1}: ${l.title}${levels[l.id]?.solved ? ', solved' : ''}`} onClick={() => open(l)}>{i + 1}</button>)}</nav>
  return (
    <div className="jv tg" style={{ '--night': SUBJECT_COLORS[unit.subject] } as React.CSSProperties}>
      {chosen ? <Play key={chosen.id} game={game} level={chosen} signedIn={signedIn} levels={strip} onBack={() => setParams({})} onNext={next ? () => open(next) : null} /> : (
        <>
          <Backdrop game={game} />
          <header className="bar-top" style={{ zIndex: 5 }}><button type="button" className="icon" aria-label="Back" onClick={() => (history.length > 1 ? navigate(-1) : navigate('/games'))}><ArrowLeft size={20} /></button><span className="fill" /><Link className="alt" to={`/learn/${unit.id}`}><BookOpen size={18} aria-hidden />{unit.name}</Link></header>
          <main className="intro"><div>
            <div><p className="dim" style={{ marginBottom: 10, fontSize: 15.5 }}>{SUBJECT_NAMES[unit.subject]}: {topic.name}</p><h1>{game.name}</h1></div>
            <p className="lead">{game.tagline}</p>
            <button type="button" className="go" style={{ minWidth: 190, minHeight: 54, justifySelf: 'start' }} onClick={() => open(first)}>{Object.values(levels).some((l) => l.solved) ? 'Continue' : 'Play'}</button>
            <section><h3>Levels</h3><ol className="pick">{game.levels.map((l, i) => { const mine = levels[l.id]; return <li key={l.id}><button type="button" className={l === first ? 'now' : ''} onClick={() => open(l)}><strong>{i + 1}. {l.title}</strong><span><span className="hard">{([1, 2, 3] as const).map((n) => <i key={n} className={n <= l.difficulty ? 'on' : ''} />)}<em>{HARD[l.difficulty].name}</em></span>{mine?.solved && <span className="done"><Check size={15} strokeWidth={3} aria-label="Solved, best score" />{mine.best}</span>}</span></button></li> })}</ol></section>
            {game.ideas.map((c) => <section key={c.title} className="idea"><h3>{c.title}</h3><p>{c.text}</p></section>)}
            <section><h3>How to play</h3><ol>{game.how.map((h) => <li key={h}>{h}</li>)}</ol></section>
            <section><h3>Afterwards you can</h3><ul>{game.goals.map((g) => <li key={g}>{g}</li>)}</ul></section>
            <section><h3>Worth knowing by heart</h3><dl className="maths-list">{game.formulas.map(([m, w]) => <div key={m} style={{ display: 'contents' }}><dt>{m}</dt><dd>{w}</dd></div>)}</dl></section>
          </div></main>
        </>
      )}
    </div>
  )
}
