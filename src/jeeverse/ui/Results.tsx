import { useEffect, useState } from 'react'
import { medalFor, QUESTION_XP, type Medal, type MissionId } from '../../../shared/jeeverse'
import { play } from '../core/audio'
import { recordSolved, useSave, type Reward } from '../core/save'
import { MISSIONS, type Question } from '../learning/content'
import type { RiverResult } from '../sim/river'
import type { Result } from '../sim/types'
import { Chart, RiverMap, RouteMap, Triangle } from './charts'

export function MedalIcon({ medal, size = 40 }: { medal: Medal | null; size?: number }) {
  const c = medal ? `var(--${medal})` : 'var(--empty, rgb(255 255 255 / .34))'
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" role="img" aria-label={medal ? `${medal} medal` : 'No medal yet'} style={{ flex: 'none' }}>
      {medal && <path d="M13 2h9l5 15h-8zM35 2h-9l-5 15h8z" fill="#ff8f6b" />}
      <circle cx="24" cy="30" r="15" fill={medal ? c : 'none'} stroke={c} strokeWidth="3" />{medal && <><circle cx="24" cy="30" r="10.5" fill="none" stroke="rgb(0 0 0 / .28)" strokeWidth="2" /><path d="M24 23l2.2 4.6 5 .6-3.7 3.4 1 5L24 34.2l-4.5 2.4 1-5-3.7-3.4 5-.6z" fill="rgb(0 0 0 / .45)" /></>}
    </svg>
  )
}

function Ask({ question }: { question: Question }) {
  const solved = useSave().solved.some((s) => s.question === question.id)
  const [pick, setPick] = useState<number | null>(null)
  const [paid, setPaid] = useState(false)
  const right = pick === question.answer
  const answer = (i: number) => { setPick(i); const ok = i === question.answer; play(ok ? 'good' : 'bad'); if (ok && recordSolved(question.id)) setPaid(true) }
  return (
    <section className="box stack">
      <p style={{ fontSize: 17, fontWeight: 600 }}>{question.text}</p>
      <div className="stack" style={{ gap: 7 }}>{question.options.map((o, i) => <button key={o} type="button" className={`opt${pick !== null && i === question.answer && right ? ' right' : ''}${pick === i && !right ? ' wrong' : ''}`} disabled={right} onClick={() => answer(i)}>{o}</button>)}</div>
      {pick !== null && <p role="status">{right ? <><b className="t-good">Correct{paid ? `, +${QUESTION_XP} XP` : ''}.</b> {question.why}</> : <><b className="t-bad">Not that one.</b> Try again: {MISSIONS[question.id.split('-')[0] as MissionId].hint}</>}</p>}
      {pick === null && solved && <p className="dim">Solved before.</p>}
    </section>
  )
}

export function Questions({ mission }: { mission: MissionId }) { return <div className="stack">{MISSIONS[mission].questions.map((q) => <Ask key={q.id} question={q} />)}</div> }

const isRiver = (r: Result): r is RiverResult => 'vectors' in r

export function Results({ mission, result, reward, next, onRetry, onNext, onHome }: { mission: MissionId; result: Result; reward: Reward; next: MissionId | null; onRetry: () => void; onNext: () => void; onHome: () => void }) {
  const medal = medalFor(result.score)
  const [shown, setShown] = useState(0)
  const [tab, setTab] = useState<'score' | 'graphs' | 'why' | 'jee'>('score')
  useEffect(() => {
    if (medal) play('medal')
    const start = performance.now()
    let id = requestAnimationFrame(function run(now) { const t = Math.min(1, (now - start) / 900); setShown(Math.round(result.score * (1 - (1 - t) ** 3))); if (t < 1) id = requestAnimationFrame(run) })
    return () => cancelAnimationFrame(id)
  }, [result, medal])
  const { before, after } = reward
  const news = [
    ...(after.level > before.level ? [`Level ${after.level}: ${after.rank}`] : []),
    ...after.daily.filter((d, i) => d.done && !before.daily[i].done).map((d) => `Daily mission done: ${d.text}`),
    ...(next && after.unlocked[next] && !before.unlocked[next] ? [`Unlocked: ${MISSIONS[next].title}`] : []),
    ...(after.achievements.length > before.achievements.length ? [`${after.achievements.length - before.achievements.length} new achievement${after.achievements.length - before.achievements.length > 1 ? 's' : ''}`] : []),
  ]
  const old = before.best[mission]
  return (
    <div className="sheet solid">
      <header><h2>{MISSIONS[mission].title}</h2><span className="fill" /><div role="tablist" className="given" style={{ flexWrap: 'nowrap', overflowX: 'auto' }}>{([['score', 'Score'], ['graphs', 'Graphs'], ['why', 'The maths'], ['jee', 'JEE questions']] as const).map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={tab === id} className="tab" onClick={() => setTab(id)}>{label}</button>)}</div></header>
      <div className="result scroll" style={{ minHeight: 0 }}>
        <aside className="verdict">
          <MedalIcon medal={medal} size={84} />
          <div className="score num">{shown}</div>
          <p style={{ fontWeight: 700, fontSize: 17 }}>{medal ? `${medal[0].toUpperCase()}${medal.slice(1)} medal` : 'No medal. 50 earns bronze'}</p>
          <p className="dim num">{old && old.score >= result.score ? `Personal best ${old.score}` : 'New personal best'}{reward.xp > 0 ? `, +${reward.xp} XP` : ''}</p>
          <div style={{ width: '100%' }}><div className="bar"><i style={{ width: `${(after.into / after.span) * 100}%` }} /></div><p className="dim num">Level {after.level}, {after.span - after.into} XP to go</p></div>
          {news.map((n) => <p key={n} style={{ color: 'var(--gold)', fontWeight: 700 }}>{n}</p>)}
          <div className="given" style={{ justifyContent: 'center' }}>
            {next && after.unlocked[next] && <button type="button" className="go" onClick={onNext}>Next mission</button>}
            <button type="button" className={next && after.unlocked[next] ? 'alt' : 'go'} onClick={onRetry}>Retry</button><button type="button" className="alt" onClick={onHome}>All levels</button>
          </div>
        </aside>
        <div className="scroll stack" role="tabpanel">
          {tab === 'score' && <>
            <div className="stack">{result.parts.map((p) => <div key={p.label} className="part"><b>{p.label}</b><b className="num">{Math.round(p.score)}</b><div className="bar"><i style={{ width: `${p.score}%`, background: p.score >= 85 ? 'var(--good)' : p.score >= 50 ? 'var(--gold)' : 'var(--bad)' }} /></div><p className="dim">{p.detail}</p></div>)}</div>
            <dl className="stats num" style={{ margin: 0, width: 'max-content', maxWidth: '100%', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, auto))' }}>{[{ label: 'Accuracy', value: `${result.accuracy}%` }, ...result.stats].map((s) => <div key={s.label}><span>{s.label}</span><b style={{ whiteSpace: 'normal' }}>{s.value}</b></div>)}</dl>
            <section className="box"><h3 style={{ fontSize: 17, marginBottom: 6 }}>{result.mistakes.length ? 'What to change' : 'Nothing to correct'}</h3>{result.mistakes.length ? <ul className="rules">{result.mistakes.map((m) => <li key={m}>{m}</li>)}</ul> : <p>Clean run. The maths behind it is one tab over.</p>}</section>
          </>}
          {tab === 'graphs' && <div className="graphs">
            {result.route && <RouteMap route={result.route} />}
            {isRiver(result) && result.river && <RiverMap {...result.river} />}
            {isRiver(result) && result.vectors.map((v) => <figure key={v.title} className="box"><h3 style={{ fontSize: 16 }}>{v.title}: velocities</h3><Triangle water={v.water} current={v.current} size={160} /><figcaption>Averages over the run, drawn to scale. Up is across, right is downstream.</figcaption></figure>)}
            {result.graphs.map((g) => <Chart key={g.title} graph={g} />)}
            {!result.graphs.length && <p>There was nothing to plot this time.</p>}
          </div>}
          {tab === 'why' && <div className="graphs maths">{result.maths.map((m) => <section key={m.title} className="box"><b className="dim">{m.title}</b>{m.lines.map((l) => <p key={l} className="num">{l}</p>)}</section>)}</div>}
          {tab === 'jee' && <Questions mission={mission} />}
        </div>
      </div>
    </div>
  )
}
