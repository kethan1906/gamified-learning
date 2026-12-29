/** JEEVERSE: lobby, missions, briefing, play and results. Screens are plain state; the 3D showroom stays behind the menus. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Award, Flame, History, Lock, LogIn, Settings2 } from 'lucide-react'
import '@fontsource-variable/hanken-grotesk/wght.css'
import './ui/jeeverse.css'
import { ACHIEVEMENTS, GAMES, gameOf, PAINTS, type GameKey, type MissionId } from '../../shared/jeeverse'
import { play as sound, startMusic, wakeAudio } from './core/audio'
import { connect, recordRun, useProgress, useSave, type Reward } from './core/save'
import { activeTier, isTouch, settings } from './core/settings'
import { useStore } from './core/store'
import { LESSONS, MISSIONS } from './learning/content'
import type { Result } from './sim/types'
import Play from './ui/Play'
import { MedalIcon, Questions, Results } from './ui/Results'
import { SettingsPanel } from './ui/Settings'
import { Showroom, WORLD_COLORS } from './ui/showroom'
import { Visual } from './ui/visuals'

type Screen =
  | { at: 'lobby' } | { at: 'missions' } | { at: 'awards' } | { at: 'settings' } | { at: 'history' }
  | { at: 'brief'; mission: MissionId } | { at: 'play'; mission: MissionId; setup: number[]; take: number } | { at: 'results'; mission: MissionId; setup: number[]; result: Result; reward: Reward }
export interface JeeverseProps { user?: { id: number; name: string } | null; links?: React.ReactNode; signIn?: string; more?: React.ReactNode; /** One game by itself, without the lobby around it. */ only?: Only }
interface Only { game: GameKey; about: string; onBack: () => void; link: React.ReactNode }

const STORY: Record<GameKey, string> = {
  velocity: 'Hold a velocity to the metre per second, then prove that the long road and the short road have the same displacement.',
  acceleration: 'Set your acceleration, launch through the gates, and stop a sports car on a painted line in the rain.',
  river: 'The river pushes. You steer. Every crossing is a sum of two arrows.',
  lab: 'Real quantities, real stoichiometry. Pour, titrate, precipitate, and build a cold pack that works.',
}

const goFullscreen = async () => {
  if (!isTouch()) return
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen()
    await (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape')
  } catch { /* iPhones refuse; the turn-your-phone notice covers it */ }
}

function Backdrop({ game, view }: { game: GameKey; view: React.MutableRefObject<Showroom | null> }) {
  const host = useRef<HTMLDivElement>(null)
  const [dead, setDead] = useState(false)
  const first = useRef(game)
  useEffect(() => {
    const canvas = document.createElement('canvas')
    canvas.className = 'stage'
    host.current!.append(canvas)
    let room: Showroom | null = null
    try { room = view.current = new Showroom(canvas, activeTier(), first.current) } catch { setDead(true) }
    if (import.meta.env.DEV) Object.assign(window, { room })
    const unsubscribe = settings.subscribe(() => room?.paint())
    return () => { unsubscribe(); room?.dispose(); view.current = null; canvas.remove() }
  }, [view])
  useEffect(() => { first.current = game; view.current?.select(game) }, [game, view])
  const drag = useRef(0)
  return <div ref={host} style={{ position: 'absolute', inset: 0, touchAction: 'none' }} onPointerDown={(e) => { drag.current = e.clientX; e.currentTarget.setPointerCapture(e.pointerId) }} onPointerMove={(e) => { if (e.buttons) { view.current?.spin(e.clientX - drag.current); drag.current = e.clientX } }}>{dead && <p style={{ padding: 90 }}>This device cannot start WebGL 2, which the 3D games need. Lessons and questions still work.</p>}</div>
}

function Lobby({ game, setGame, go, user, links, signIn, more }: { game: GameKey; setGame: (g: GameKey) => void; go: (s: Screen) => void } & JeeverseProps) {
  const p = useProgress(), save = useSave(), current = GAMES.find((g) => g.id === game)!, paint = useStore(settings).paint
  const upNext = current.missions.find((m) => p.unlocked[m] && !p.best[m]?.medal) ?? current.missions[0]
  return (
    <div className="lobby">
      <header>
        <button type="button" className="who" onClick={() => go({ at: 'history' })} aria-label={`${user?.name ?? save.name}, level ${p.level}. Open history`}>
          <span className="lvl num">{p.level}</span><span style={{ display: 'grid', textAlign: 'left', width: 158, whiteSpace: 'nowrap' }}><b style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{user?.name ?? save.name}</b><span className="bar"><i style={{ width: `${(p.into / p.span) * 100}%` }} /></span><small className="dim num"><span className="title">{p.rank}, </span>{p.into}/{p.span} XP</small></span>
        </button>
        <span className="who num streak" style={{ padding: '10px 14px' }} title="Days in a row"><Flame size={18} aria-hidden />{p.streak}</span>
        <span className="fill" />
        {links}
        {!user && signIn && <a className="icon" href={signIn} aria-label="Sign in to save progress"><LogIn size={20} /></a>}
        <button type="button" className="icon" aria-label="Achievements" onClick={() => go({ at: 'awards' })}><Award size={20} /></button>
        <button type="button" className="icon" aria-label="History" onClick={() => go({ at: 'history' })}><History size={20} /></button>
        <button type="button" className="icon" aria-label="Settings" onClick={() => go({ at: 'settings' })}><Settings2 size={20} /></button>
      </header>
      <section className="hero">
        <span className="brand">JEEVERSE</span>
        <h1>{current.name}</h1>
        <p className="story" style={{ fontSize: 17 }}>{STORY[game]}</p>
        <div className="given" style={{ alignItems: 'center' }}><button type="button" className="go big" onClick={() => go({ at: 'brief', mission: upNext })}>Play now</button><button type="button" className="alt" onClick={() => go({ at: 'missions' })}>All missions</button></div>
        <p className="dim">Up next: {MISSIONS[upNext].title}. {MISSIONS[upNext].concept}</p>
      </section>
      <aside className="side">
        <b>Today</b>
        <ul>{p.daily.map((d) => <li key={d.id}><span style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><span className={d.done ? 't-good' : ''}>{d.text}</span><span className="num">{d.have}/{d.goal}</span></span><span className="bar"><i style={{ width: `${(d.have / d.goal) * 100}%`, background: d.done ? 'var(--good)' : undefined }} /></span></li>)}</ul>
        {(game === 'velocity' || game === 'acceleration') && <><b>Paint</b><div className="given paint" style={{ flexWrap: 'nowrap', gap: 7 }} role="group" aria-label="Car paint">{PAINTS.map((c) => { const locked = p.level < c.level; return <button key={c.id} type="button" disabled={locked} aria-pressed={paint === c.id} aria-label={locked ? `${c.name}, unlocks at level ${c.level}` : c.name} title={locked ? `Level ${c.level}` : c.name} onClick={() => settings.set((s) => ({ ...s, paint: c.id }))} style={{ flex: '1 1 0', maxWidth: 30, aspectRatio: '1', borderRadius: 99, background: c.color, outline: paint === c.id ? '3px solid var(--ink)' : undefined, outlineOffset: 2, display: 'grid', placeItems: 'center' }}>{locked && <Lock size={13} aria-hidden />}</button> })}</div></>}
      </aside>
      <nav className="worlds" aria-label="Game worlds">
        {GAMES.map((g) => <button key={g.id} type="button" className="world" aria-pressed={g.id === game} onClick={() => { wakeAudio(); sound('tap'); setGame(g.id) }}><small>{g.world === 'physics' ? 'Physics world' : 'Chemistry world'}</small><strong>{g.name}</strong><span className="pips">{g.missions.map((m) => <MedalIcon key={m} medal={p.best[m]?.medal ?? null} size={21} />)}</span></button>)}
        {more}
      </nav>
    </div>
  )
}

const Paint = () => { const { level } = useProgress(), paint = useStore(settings).paint; return <div className="given paint" role="group" aria-label="Car paint">{PAINTS.map((c) => { const locked = level < c.level; return <button key={c.id} type="button" disabled={locked} aria-pressed={paint === c.id} aria-label={locked ? `${c.name}, unlocks at level ${c.level}` : c.name} title={locked ? `Level ${c.level}` : c.name} onClick={() => settings.set((s) => ({ ...s, paint: c.id }))} style={{ width: 32, height: 32, borderRadius: 10, background: c.color, outline: paint === c.id ? '3px solid var(--ink)' : undefined, outlineOffset: 2, display: 'grid', placeItems: 'center' }}>{locked && <Lock size={13} aria-hidden />}</button> })}</div> }

/** The start of one game, in the same form as the other games of the syllabus. */
function Intro({ only, go }: { only: Only; go: (s: Screen) => void }) {
  const p = useProgress(), g = GAMES.find((x) => x.id === only.game)!, lesson = LESSONS[g.id], upNext = g.missions.find((m) => p.unlocked[m] && !p.best[m]?.medal) ?? g.missions[0]
  return (
    <div className="tg">
      <header className="bar-top" style={{ zIndex: 5 }}><button type="button" className="icon" aria-label="Back" onClick={only.onBack}><ArrowLeft size={20} /></button><span className="fill" /><button type="button" className="icon" aria-label="Achievements" onClick={() => go({ at: 'awards' })}><Award size={20} /></button><button type="button" className="icon" aria-label="History" onClick={() => go({ at: 'history' })}><History size={20} /></button><button type="button" className="icon" aria-label="Settings" onClick={() => go({ at: 'settings' })}><Settings2 size={20} /></button>{only.link}</header>
      <main className="intro"><div>
        <div><p className="dim" style={{ marginBottom: 10, fontSize: 15.5 }}>{only.about}</p><h1>{g.name}</h1></div>
        <p className="lead">{STORY[g.id]}</p>
        <button type="button" className="go" style={{ minWidth: 190, minHeight: 54, justifySelf: 'start' }} onClick={() => go({ at: 'brief', mission: upNext })}>{g.missions.some((m) => p.best[m]) ? 'Continue' : 'Play'}</button>
        <section><h3>Levels</h3><ol className="pick">{g.missions.map((m, i) => { const best = p.best[m], open = p.unlocked[m]; return <li key={m}><button type="button" className={m === upNext ? 'now' : ''} disabled={!open} onClick={() => go({ at: 'brief', mission: m })}><strong>{i + 1}. {MISSIONS[m].title}</strong><span><span>{open ? MISSIONS[m].concept : `Bronze in level ${i} unlocks it`}</span>{best?.medal ? <span className="done"><MedalIcon medal={best.medal} size={20} />{best.score}</span> : !open && <Lock size={16} aria-hidden />}</span></button></li> })}</ol></section>
        {(g.id === 'velocity' || g.id === 'acceleration') && <section><h3>Car paint</h3><Paint /></section>}
        {lesson.cards.slice(0, 3).map((c) => <section key={c.title} className="idea"><h3>{c.title}</h3><p>{c.text}</p></section>)}
        <section><h3>Worth knowing by heart</h3><dl className="maths-list">{lesson.formulas.map((f) => <div key={f.math} style={{ display: 'contents' }}><dt>{f.math}</dt><dd>{f.means}</dd></div>)}</dl></section>
      </div></main>
    </div>
  )
}

const Head = ({ title, onBack, children }: { title: string; onBack: () => void; children?: React.ReactNode }) => <header><button type="button" className="icon" aria-label="Back" onClick={onBack}><ArrowLeft size={20} /></button><h2>{title}</h2><span className="fill" />{children}</header>

function Missions({ game, go }: { game: GameKey; go: (s: Screen) => void }) {
  const p = useProgress(), g = GAMES.find((x) => x.id === game)!
  const cleared = g.missions.filter((m) => p.best[m]?.medal).length
  return (
    <div className="sheet"><Head title={g.name} onBack={() => go({ at: 'lobby' })}><span className="dim">{g.chapter}: {cleared} of {g.missions.length} cleared</span></Head>
      <div className="scroll"><div className="missions">{g.missions.map((m, i) => { const b = p.best[m], open = p.unlocked[m]; return <button key={m} type="button" className="mission" disabled={!open} onClick={() => go({ at: 'brief', mission: m })}>{open ? <MedalIcon medal={b?.medal ?? null} size={46} /> : <Lock size={26} style={{ justifySelf: 'center' }} aria-hidden />}<span><strong>{MISSIONS[m].title}</strong><span className="dim">{open ? MISSIONS[m].concept : `Earn bronze in ${MISSIONS[g.missions[i - 1]].title} to unlock`}</span></span><span className="num" style={{ textAlign: 'right' }}>{b ? <><b style={{ fontSize: 22 }}>{b.score}</b><br /><span className="dim">{b.plays} play{b.plays === 1 ? '' : 's'}</span></> : open ? 'New' : ''}</span></button> })}</div></div>
    </div>
  )
}

function Brief({ mission, onBack, onStart }: { mission: MissionId; onBack: () => void; onStart: (setup: number[]) => void }) {
  const m = MISSIONS[mission], g = gameOf(mission), lesson = LESSONS[g.id]
  const plays = useProgress().best[mission]?.plays ?? 0
  const [tab, setTab] = useState<'learn' | 'mission' | 'jee'>(plays ? 'mission' : 'learn')
  const [dials, setDials] = useState(m.dials.map((d) => d.start))
  const [hint, setHint] = useState(false)
  const set = (i: number, v: number) => { const d = m.dials[i]; setDials((now) => now.map((x, k) => (k === i ? Math.min(d.max, Math.max(d.min, Math.round(v / d.step) * d.step)) : x))) }
  const show = (v: number, step: number) => (step < 1 ? v.toFixed(1) : String(Math.round(v)))
  return (
    <div className="sheet solid"><Head title={m.title} onBack={onBack}><div role="tablist" className="given" style={{ flexWrap: 'nowrap' }}>{([['learn', 'Learn'], ['mission', 'Mission'], ['jee', 'JEE questions']] as const).map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={tab === id} className="tab" onClick={() => setTab(id)}>{label}</button>)}</div></Head>
      {tab === 'learn' && <div className="scroll stack" role="tabpanel">
        <div className="cards">{lesson.cards.map((c) => <section key={c.title} className="box"><h3>{c.title}</h3>{c.visual && <Visual id={c.visual} />}<p>{c.text}</p></section>)}
          <section className="box"><h3>Formulas</h3>{lesson.formulas.map((f) => <div key={f.math} className="fact"><b>{f.math}</b><span className="dim">{f.means}</span></div>)}</section>
          <section className="box"><h3>Words you need</h3>{lesson.terms.map(([t, d]) => <div key={t} className="fact"><b>{t}</b><span className="dim">{d}</span></div>)}</section></div>
        <div style={{ position: 'sticky', bottom: 0, display: 'flex', justifyContent: 'flex-end' }}><button type="button" className="go" onClick={() => setTab('mission')}>To the mission</button></div>
      </div>}
      {tab === 'mission' && <div className="two" role="tabpanel" style={{ minHeight: 0 }}>
        <div className="scroll stack"><p style={{ fontSize: 17 }}>{m.story}</p><ul className="rules">{m.rules.map((r) => <li key={r}>{r}</li>)}</ul>
          <p className="dim">{g.id === 'lab' ? 'All experiments are virtual and simplified. Do not repeat them at home.' : g.id === 'river' ? (isTouch() ? 'Arrows steer. Brake slows the engine.' : 'A and D or arrow keys steer, W and S for the engine. Esc pauses.') : isTouch() ? 'Arrows steer. The higher you press a pedal, the harder it works.' : 'W accelerate, S brake, A and D steer, Space handbrake, Esc pause. Tap a key for a light touch.'}</p></div>
        <div className="scroll stack"><section className="box stack"><h3 style={{ fontSize: 20 }}>{m.ask}</h3><div className="given">{m.given.map((x) => <span key={x}>{x}</span>)}</div>
          {m.dials.map((d, i) => <div key={d.label} className="dial"><span className="dim">{d.label}</span><output className="num">{show(dials[i], d.step)} {d.unit}</output><div className="row"><button type="button" aria-label={`Lower ${d.label}`} onClick={() => set(i, dials[i] - d.step)}>−</button><input type="range" aria-label={d.label} min={d.min} max={d.max} step={d.step} value={dials[i]} onChange={(e) => set(i, +e.target.value)} /><button type="button" aria-label={`Raise ${d.label}`} onClick={() => set(i, dials[i] + d.step)}>+</button></div></div>)}
          {hint ? <p style={{ color: 'var(--gold)' }}>{m.hint}</p> : <button type="button" className="tab" style={{ justifySelf: 'start', padding: 0 }} onClick={() => setHint(true)}>Show a hint</button>}</section>
          <button type="button" className="go big" onClick={() => { wakeAudio(); void goFullscreen(); onStart(dials) }}>Start</button></div>
      </div>}
      {tab === 'jee' && <div className="scroll" role="tabpanel"><Questions mission={mission} /></div>}
    </div>
  )
}

function Awards({ onBack }: { onBack: () => void }) {
  const p = useProgress()
  return <div className="sheet solid"><Head title="Achievements" onBack={onBack}><span className="dim num">{p.achievements.length} of {ACHIEVEMENTS.length}</span></Head><div className="scroll stack"><section className="box stack" style={{ maxWidth: 560 }}><b>Level {p.level}, {p.rank}. {p.into} of {p.span} XP to the next.</b><span className="bar"><i style={{ width: `${(p.into / p.span) * 100}%` }} /></span>{p.daily.map((d) => <span key={d.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><span className={d.done ? 't-good' : 'dim'}>Today: {d.text.toLowerCase()}</span><span className="num">{d.have}/{d.goal}</span></span>)}</section><div className="awards">{ACHIEVEMENTS.map((a) => { const has = p.achievements.includes(a.id); return <div key={a.id} className={has ? '' : 'off'}><b style={{ fontSize: 17, color: has ? 'var(--gold)' : undefined }}>{a.name}</b><p className="dim">{a.how}</p></div> })}</div></div></div>
}
function Past({ onBack }: { onBack: () => void }) {
  const runs = useSave().runs
  return <div className="sheet solid"><Head title="History" onBack={onBack}><span className="dim num">{runs.length} runs</span></Head><div className="scroll">{runs.length ? <div className="missions">{[...runs].reverse().slice(0, 60).map((r) => <div key={r.id} className="mission"><MedalIcon medal={r.score >= 85 ? 'gold' : r.score >= 70 ? 'silver' : r.score >= 50 ? 'bronze' : null} size={36} /><span><strong>{MISSIONS[r.mission].title}</strong><span className="dim num">{new Date(r.at).toLocaleString()}</span></span><span className="num" style={{ textAlign: 'right' }}><b style={{ fontSize: 22 }}>{r.score}</b><br /><span className="dim">{r.time.toFixed(1)} s</span></span></div>)}</div> : <p>No runs yet. Your finished missions will be listed here.</p>}</div></div>
}

export default function Jeeverse({ user, links, signIn, more, only }: JeeverseProps) {
  const [screen, setScreen] = useState<Screen>({ at: 'lobby' })
  const [game, setGame] = useState<GameKey>(() => only?.game ?? GAMES.find((g) => g.id === new URLSearchParams(location.search).get('game'))?.id ?? 'velocity')
  const room = useRef<Showroom | null>(null)
  const known = user === undefined ? undefined : user?.id ?? null, name = user?.name
  useEffect(() => { if (known !== undefined) void connect(known === null ? null : { id: known, name: name! }) }, [known, name])

  const go = useCallback((next: Screen) => { wakeAudio(); sound('tap'); if (next.at !== 'play') startMusic('lobby'); setScreen(next) }, [])
  // The phone's back button leaves a screen, not the game.
  const inside = screen.at !== 'lobby'
  useEffect(() => {
    if (!inside || import.meta.env.VITE_JEEVERSE_STATIC === '1') return     // an embedded page does not own the history
    try { history.pushState({ jeeverse: true }, '') } catch { return }
    const back = () => setScreen({ at: 'lobby' })
    addEventListener('popstate', back)
    return () => { removeEventListener('popstate', back); if ((history.state as { jeeverse?: boolean } | null)?.jeeverse) history.back() }
  }, [inside])

  const finish = useMemo(() => (screen.at !== 'play' ? () => {} : (result: Result) => setScreen({ at: 'results', mission: screen.mission, setup: screen.setup, result, reward: recordRun(screen.mission, result.score, result.time) })), [screen])
  const after = (m: MissionId): MissionId | null => { const list = gameOf(m).missions as readonly MissionId[]; const i = list.indexOf(m); return list[i + 1] ?? null }
  const menu = screen.at !== 'play' && screen.at !== 'results'
  return (
    <div className="jv" style={{ '--night': WORLD_COLORS[game] } as React.CSSProperties}>
      {menu && <Backdrop game={game} view={room} />}
      {screen.at === 'lobby' && only && <Intro only={only} go={go} />}
      {screen.at === 'lobby' && !only && <Lobby game={game} setGame={setGame} go={go} user={user} links={links} signIn={signIn} more={more} />}
      {screen.at === 'missions' && <Missions game={game} go={go} />}
      {screen.at === 'awards' && <Awards onBack={() => go({ at: 'lobby' })} />}
      {screen.at === 'history' && <Past onBack={() => go({ at: 'lobby' })} />}
      {screen.at === 'settings' && <div className="sheet solid"><Head title="Settings" onBack={() => go({ at: 'lobby' })} /><div className="scroll"><SettingsPanel /><p className="dim" style={{ marginTop: 18 }}>The car is an original JEEVERSE design. Trees made with EZ-Tree by Daniel Greenheck, MIT.</p></div></div>}
      {screen.at === 'brief' && <Brief key={screen.mission} mission={screen.mission} onBack={() => go({ at: only ? 'lobby' : 'missions' })} onStart={(setup) => { setGame(gameOf(screen.mission).id); setScreen({ at: 'play', mission: screen.mission, setup, take: 0 }) }} />}
      {screen.at === 'play' && <Play key={screen.take} mission={screen.mission} setup={screen.setup} onDone={finish} onQuit={() => go({ at: only ? 'lobby' : 'missions' })} onRestart={() => setScreen({ ...screen, take: screen.take + 1 })} />}
      {screen.at === 'results' && <Results mission={screen.mission} result={screen.result} reward={screen.reward} next={after(screen.mission)} onRetry={() => go({ at: 'brief', mission: screen.mission })} onNext={() => go({ at: 'brief', mission: after(screen.mission)! })} onHome={() => go({ at: 'lobby' })} />}
    </div>
  )
}
