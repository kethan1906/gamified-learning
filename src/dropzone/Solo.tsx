/** DropZone on its own page: four tiers of levels, and what each one teaches. */
import { useCallback, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Users } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import type { Mission } from '../../shared/dropzone/sim'
import { levelXp, type Level, type TopicGame } from '../../shared/games'
import { TIERS } from '../../shared/games/dropzone'
import { BADGES } from '../../shared/progression'
import { play as sound, wakeAudio } from '../jeeverse/core/audio'
import { api } from '../lib/api'
import { cover } from '../topic/covers'
import { recordGuest } from '../topic/progress'
import type { Judged } from '../topic/Workbench'
import DropZone from './DropZone'

type Best = Record<string, { solved: boolean; best: number }>
export default function Solo({ game, levels, signedIn }: { game: TopicGame; levels: Best; signedIn: boolean }) {
  const [params, setParams] = useSearchParams(), navigate = useNavigate(), client = useQueryClient(), [take, setTake] = useState(0), index = game.levels.findIndex((l) => l.id === params.get('level')), level = game.levels[index] as Level<Mission> | undefined, next = index >= 0 ? game.levels[index + 1] : undefined
  const open = (id: string) => { wakeAudio(); sound('tap'); setTake(0); setParams({ level: id }) }
  const judge = useCallback(async (move: number[]): Promise<Judged> => {
    if (!signedIn) { const v = game.judge(level!.data, move); recordGuest(level!.id, v.score, v.solved); return { verdict: v, note: <p className="dim">Score kept on this device. <Link className="link" to="/register">Make an account</Link> to earn XP.</p> } }
    const begun = await api.startPlay(game.id, level!.id), r = await api.move(begun.id, move)
    for (const key of ['me', 'learning', 'dashboard', 'unit', 'leaderboard', 'notifications', 'shop', 'assignments', 'plays']) void client.invalidateQueries({ queryKey: [key] })
    return { verdict: r.verdict, note: <p>{r.xp ? <b className="earned">+{r.xp} XP</b> : <b className="note">{r.verdict.solved ? 'No new XP: your best score stands.' : 'XP is paid when all objectives are met.'}</b>}{r.newBadges.map((id) => <b key={id} className="note"> New badge: {BADGES.find((b) => b.id === id)!.name}.</b>)}</p> }
  }, [client, game, level, signedIn])

  if (level) return (
    <DropZone key={`${level.id}-${take}`} level={level} judge={judge} guide={level.difficulty < 3 && level.id !== 'drop-9'} onAgain={() => setTake(take + 1)}
      top={<><button type="button" className="icon" aria-label="All levels" onClick={() => setParams({})}><ArrowLeft size={20} /></button><h1>{level.title}<small>DropZone, level {index + 1} of {game.levels.length}</small></h1><span className="fill" /></>}
      foot={next ? <button type="button" className="go" onClick={() => open(next.id)}>Next level</button> : <button type="button" className="go" onClick={() => setParams({})}>All levels</button>} />
  )
  const first = game.levels.find((l) => !levels[l.id]?.solved) ?? game.levels[0]
  return (
    <>
      <div className="dz-poster" style={{ backgroundImage: `url(${cover('dropzone')})` }} aria-hidden />
      <header className="bar-top" style={{ zIndex: 5 }}><button type="button" className="icon" aria-label="Back" onClick={() => (history.length > 1 ? navigate(-1) : navigate('/games'))}><ArrowLeft size={20} /></button><span className="fill" />{signedIn && <Link className="alt" to="/multiplayer?mode=duel&game=dropzone"><Users size={18} aria-hidden />Play with others</Link>}</header>
      <main className="intro"><div>
        <h1>{game.name}</h1><p className="lead">{game.tagline}</p>
        <button type="button" className="go" style={{ minWidth: 190, minHeight: 54, justifySelf: 'start' }} onClick={() => open(first.id)}>{Object.values(levels).some((l) => l.solved) ? 'Continue' : 'Play'}</button>
        <div className="dz-tiers">{TIERS.map((t, k) => <section key={t.name} className="dz-tier"><h3>{t.name}</h3><p>{t.text}</p><ul>{game.levels.slice(t.from, TIERS[k + 1]?.from).map((l, i) => <li key={l.id}><button type="button" className={levels[l.id]?.solved ? 'solved' : ''} onClick={() => open(l.id)}><span>{t.from + i + 1}. {l.title}</span><small>{levels[l.id]?.solved ? `Done, best ${levels[l.id].best}` : `Up to ${levelXp(100, l.difficulty)} XP`}</small></button></li>)}</ul></section>)}</div>
        {game.ideas.map((c) => <section key={c.title} className="idea"><h3>{c.title}</h3><p>{c.text}</p></section>)}
        <section><h3>How to play</h3><ol>{game.how.map((h) => <li key={h}>{h}</li>)}</ol></section>
        <section><h3>Worth knowing by heart</h3><dl className="maths-list">{game.formulas.map(([m, w]) => <div key={m} style={{ display: 'contents' }}><dt>{m}</dt><dd>{w}</dd></div>)}</dl></section>
      </div></main>
    </>
  )
}
