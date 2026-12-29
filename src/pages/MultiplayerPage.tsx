/** Friends, rooms and matchmaking. While a match runs, it takes the whole screen. */
import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import clsx from 'clsx'
import { Check, Copy, UserMinus, Users } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { ACTION_LIST, infoById, TOPIC_LIST } from '../../shared/games/catalogue'
import { MODES, type Mode, type RoomInfo } from '../../shared/match'
import { EXAMS, SUBJECT_NAMES, topicById, unitsFor } from '../../shared/syllabus'
import { Button, Confirm, Empty, PageHeader, Panel, QueryState } from '../components/ui'
import Avatar from '../components/ui/Avatar'
import { useMe } from '../hooks/useMe'
import { api } from '../lib/api'
import MatchView from '../match/MatchView'
import { useMatch, type Match } from '../match/useMatch'

const copy = (text: string, what: string) => void navigator.clipboard.writeText(text).then(() => toast.success(`${what} copied`), () => toast.error('Copying is blocked here. Select it by hand.'))

function FriendsPanel({ m }: { m: Match }) {
  const client = useQueryClient(), friends = useQuery({ queryKey: ['friends'], queryFn: api.friends, refetchInterval: 20_000 }), [code, setCode] = useState(''), [going, setGoing] = useState<{ id: number; name: string } | null>(null), refresh = () => void client.invalidateQueries({ queryKey: ['friends'] })
  const add = useMutation({ mutationFn: () => api.addFriend(code), onSuccess: (r) => { toast.success(r.friends ? `You and ${r.name} are friends now` : `Request sent to ${r.name}`); setCode(''); refresh() }, onError: (e) => toast.error(e.message) })
  const act = useMutation({ mutationFn: (f: () => Promise<unknown>) => f(), onSuccess: refresh, onError: (e) => toast.error(e.message) })
  return (
    <Panel title="Friends">
      <QueryState query={friends}>{(f) => <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><span className="hint">Your friend code</span><p className="code">{f.code}</p></div><Button small onClick={() => copy(f.code, 'Friend code')}><Copy size={16} aria-hidden />Copy</Button></div>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); add.mutate() }}><input className="input min-w-0 flex-1 uppercase" aria-label="Friend code" placeholder="Friend's code" value={code} maxLength={12} onChange={(e) => setCode(e.target.value)} /><Button small type="submit" busy={add.isPending} disabled={code.trim().length < 6}>Add</Button></form>
        {f.incoming.map((x) => <div key={x.id} className="caption flex items-center justify-between gap-3"><span><strong>{x.name}</strong> wants to be friends</span><Button small variant="primary" onClick={() => act.mutate(() => api.acceptFriend(x.id))}>Accept</Button></div>)}
        {f.friends.length > 0 ? <ul className="grid gap-3">{f.friends.map((x) => <li key={x.id} className="flex items-center gap-3"><Avatar value={x.avatar} /><span className="min-w-0 flex-1"><strong className="block truncate">{x.name}</strong><span className="hint">{x.online ? 'Online' : 'Offline'}, rating {x.rating}</span></span>{m.room?.phase === 'lobby' && !m.room.players.some((p) => p.id === x.id) && <Button small variant="primary" onClick={() => { m.send({ t: 'invite', friend: x.id }); toast.success(`${x.name} was invited`) }}>Invite</Button>}<button type="button" className="chip !px-3" aria-label={`Remove ${x.name}`} onClick={() => setGoing(x)}><UserMinus size={16} /></button></li>)}</ul> : <Empty icon={Users} title="No friends yet"><p>Swap codes with a friend. Then you can invite each other into a room.</p></Empty>}
        <Confirm open={Boolean(going)} title={`Remove ${going?.name ?? 'this friend'}?`} action="Remove" onNo={() => setGoing(null)} onYes={() => { const { id } = going!; setGoing(null); act.mutate(() => api.removeFriend(id)) }}><p>You no longer see each other's progress. You can add each other again with a code.</p></Confirm>
        {f.outgoing.length > 0 && <p className="hint">Waiting for {f.outgoing.map((x) => x.name).join(', ')}.</p>}
      </div>}</QueryState>
    </Panel>
  )
}

function Room({ m, room }: { m: Match; room: RoomInfo }) {
  const me = room.players.find((p) => p.id === room.you)!, link = `${location.origin}/multiplayer?room=${room.code}`, students = room.players.filter((p) => !(room.classroom && p.host)), enough = room.classroom ? students.length > 0 : students.length > 1
  return (
    <Panel>
      <div className="flex flex-wrap items-start justify-between gap-4"><div><span className="hint">{MODES[room.mode].name}{room.classroom ? ', classroom' : room.teams ? ', teams' : ''}</span><h2 className="text-3xl font-extrabold">{room.title}</h2></div><div className="text-right"><span className="hint">Room code</span><p className="code !text-[44px]">{room.code}</p></div></div>
      <div className="my-5 flex flex-wrap gap-3"><Button small onClick={() => copy(link, 'Invite link')}><Copy size={16} aria-hidden />Copy the invite link</Button><Button small onClick={() => m.send({ t: 'leave' })}>Leave</Button></div>
      <ul className="grid gap-2 sm:grid-cols-2">{room.players.map((p) => <li key={p.id} className={clsx('seat', p.team !== null && `team${p.team}`)}><Avatar value={p.avatar} /><span className="min-w-0 flex-1"><strong className="block truncate">{p.name}{p.id === room.you && ' (you)'}</strong><span className="hint">{!p.online ? 'Reconnecting' : p.host ? (room.classroom ? 'Teacher' : 'Host') : `Rating ${p.rating}`}</span></span>{p.ready && <span className="badge easy"><Check size={14} aria-hidden />Ready</span>}</li>)}</ul>
      {room.teams && me.team !== null && <div className="mt-4 flex items-center gap-2" role="group" aria-label="Your team"><span>Your team</span>{([0, 1] as const).map((t) => <button key={t} type="button" className="toggle" aria-pressed={me.team === t} onClick={() => m.send({ t: 'team', team: t })}>{t ? 'Blue' : 'Orange'}</button>)}</div>}
      <div className="mt-6 flex flex-wrap items-center gap-3">
        {!room.classroom && <Button variant={me.ready ? undefined : 'primary'} onClick={() => m.send({ t: 'ready', on: !me.ready })}>{me.ready ? 'Not ready' : 'Ready'}</Button>}
        {me.host && <Button variant="primary" disabled={!enough} onClick={() => m.send({ t: 'start' })}>Start now</Button>}
        <span className="hint">{!enough ? (room.classroom ? 'Students join with the code or the link.' : 'Waiting for another player.') : room.classroom ? `${students.length} student${students.length === 1 ? '' : 's'} here.` : 'The match starts when everybody is ready.'}</span>
      </div>
    </Panel>
  )
}

function Setup({ m }: { m: Match }) {
  const { user } = useMe(), [query] = useSearchParams(), [mode, setMode] = useState<Mode>(query.get('mode') === 'duel' ? 'duel' : 'arena'), [arena, setArena] = useState<string>(user.exam), [game, setGame] = useState(infoById.has(query.get('game') ?? '') ? query.get('game')! : TOPIC_LIST[0].id), [teams, setTeams] = useState(false), [code, setCode] = useState(''), subject = mode === 'arena' ? arena : game, off = m.line !== 'open'
  if (m.waiting) return <Panel><div className="grid justify-items-center gap-4 py-8 text-center"><span className="spinner !h-10 !w-10" aria-hidden /><h2 className="text-2xl font-extrabold">Looking for {mode === 'duel' ? 'an opponent' : 'players'}</h2><p className="soft max-w-[46ch]">{m.waiting.players > 1 ? `${m.waiting.players} players are waiting. The match starts in a few seconds.` : 'You are the only one waiting for this choice right now. You can also open a room and send a friend the link.'}</p><Button onClick={() => m.send({ t: 'cancel' })}>Stop looking</Button></div></Panel>
  return (
    <Panel>
      <div className="mode-pick" role="group" aria-label="Kind of match">{(['arena', 'duel'] as const).map((k) => <button key={k} type="button" aria-pressed={mode === k} className={k} onClick={() => setMode(k)}><strong>{MODES[k].name}</strong><span>{MODES[k].text}</span></button>)}</div>
      <div className="mt-5 grid gap-4">
        {mode === 'arena' ? <label className="grid gap-1.5"><span className="font-semibold">Questions from</span><select className="input" value={arena} onChange={(e) => setArena(e.target.value)}>{(['jee', 'neet'] as const).map((e) => <option key={e} value={e}>{EXAMS[e].name}: all subjects</option>)}{(['physics', 'chemistry', 'mathematics', 'biology'] as const).map((s) => <option key={s} value={s}>{SUBJECT_NAMES[s]}</option>)}{EXAMS[user.exam].subjects.map((s) => <optgroup key={s} label={`${SUBJECT_NAMES[s]} chapters`}>{unitsFor(user.exam, s).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</optgroup>)}</select></label>
          : <label className="grid gap-1.5"><span className="font-semibold">Game</span><select className="input" value={game} onChange={(e) => setGame(e.target.value)}>{EXAMS[user.exam].subjects.map((s) => <optgroup key={s} label={SUBJECT_NAMES[s]}>{[...TOPIC_LIST, ...ACTION_LIST].filter((g) => topicById.get(g.topic)!.unit.subject === s && topicById.get(g.topic)!.unit.exams.includes(user.exam)).map((g) => <option key={g.id} value={g.id}>{g.name}: {topicById.get(g.topic)!.topic.name}</option>)}</optgroup>)}</select></label>}
        <label className="flex items-center gap-2.5"><input type="checkbox" className="h-5 w-5 accent-[var(--brand)]" checked={teams} onChange={(e) => setTeams(e.target.checked)} />Two teams (in a room). A whole team that is right earns a bonus.</label>
        <div className="flex flex-wrap gap-3"><Button variant="primary" disabled={off} onClick={() => m.send({ t: 'quick', mode, subject })}>Quick match</Button><Button disabled={off} onClick={() => m.send({ t: 'create', mode, subject, teams, classroom: false })}>Open a private room</Button>{user.role !== 'student' && <Button disabled={off} onClick={() => m.send({ t: 'create', mode, subject, teams, classroom: true })}>Open a classroom</Button>}</div>
        <p className="hint">Quick matches change your rating ({user.rating}). Rooms do not.</p>
      </div>
      <form className="rule mt-5 flex flex-wrap items-end gap-3 pt-5" onSubmit={(e) => { e.preventDefault(); m.send({ t: 'join', code }) }}><label className="grid gap-1.5"><span className="font-semibold">Have a room code?</span><input className="input !w-44 uppercase tracking-widest" value={code} maxLength={8} onChange={(e) => setCode(e.target.value)} /></label><Button type="submit" disabled={off || code.trim().length < 4}>Join</Button></form>
    </Panel>
  )
}

function Classes() {
  const list = useQuery({ queryKey: ['classes'], queryFn: api.classes })
  if (!list.data?.length) return null
  return <Panel title="Your classes"><div className="grid gap-4">{list.data.map((c) => { const mean = c.players.length ? Math.round(c.players.reduce((s, p) => s + p.score, 0) / c.players.length) : 0; return <details key={c.id} className="caption"><summary className="cursor-pointer"><strong>{c.subject}</strong>, {MODES[c.mode as Mode].name}, {new Date(c.at).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}. {c.players.length} student{c.players.length === 1 ? '' : 's'}, average {mean}</summary><table className="plain mt-3"><thead><tr><th>Place</th><th>Student</th><th>Score</th></tr></thead><tbody>{c.players.map((p) => <tr key={p.name + p.place}><td>{p.place}</td><td>{p.name}</td><td>{p.score}</td></tr>)}</tbody></table></details> })}</div></Panel>
}

export default function MultiplayerPage() {
  const m = useMatch(), { user } = useMe(), client = useQueryClient(), [params, setParams] = useSearchParams(), history = useQuery({ queryKey: ['matches'], queryFn: api.matches }), asked = useRef(false), wanted = params.get('room')
  const { line, error, over, send, room, invite, dismiss } = m
  useEffect(() => { if (wanted && line === 'open' && !asked.current) { asked.current = true; send({ t: 'join', code: wanted }); setParams({}, { replace: true }) } }, [wanted, line, send, setParams])
  // A teacher who opens a match from a classroom arrives here with the choice already made.
  const forClass = Number(params.get('class'))
  useEffect(() => { if (forClass && line === 'open' && !asked.current) { asked.current = true; send({ t: 'create', mode: params.get('mode') === 'arena' ? 'arena' : 'duel', subject: params.get('subject') ?? '', teams: params.get('teams') === '1', classroom: true, classId: forClass }); setParams({}, { replace: true }) } }, [forClass, line, send, params, setParams])
  const inside = room && room.phase !== 'lobby'
  // Some networks and browsers block live connections. After a while, say so instead of trying in silence.
  const [stuck, setStuck] = useState(false)
  useEffect(() => { if (line !== 'lost') return setStuck(false); const t = setTimeout(() => setStuck(true), 12_000); return () => clearTimeout(t) }, [line])
  useEffect(() => { if (error && !inside) toast.error(error.text) }, [error, inside])
  useEffect(() => { if (over) for (const k of ['me', 'matches', 'dashboard', 'learning', 'leaderboard', 'notifications', 'classes', 'classroom', 'plays', 'shop', 'revision']) void client.invalidateQueries({ queryKey: [k] }) }, [over, client])
  if (inside) return <MatchView m={m} />
  return (
    <>
      <PageHeader title="Multiplayer" intro="Being right counts for most of the points. Speed adds a little, and guessing adds nothing." />
      {line === 'replaced' && <p className="notice">Multiplayer is open in another tab. Close it there, then reload this page.</p>}
      {line === 'lost' && <p className="notice" role="status">Trying to reach the match server.{stuck && ' Some school and office networks block live matches. Try another network or mobile data. The rest of JEEVERSE works without it.'}</p>}
      {invite && <div className="caption flex flex-wrap items-center justify-between gap-3"><span><strong>{invite.from}</strong> invites you to {invite.title}</span><span className="flex gap-2"><Button small variant="primary" onClick={() => { send({ t: 'join', code: invite.code }); dismiss() }}>Join</Button><Button small onClick={dismiss}>Not now</Button></span></div>}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,8fr)_minmax(0,5fr)]">
        <div className="grid gap-6">{room ? <Room m={m} room={room} /> : <Setup m={m} />}{user.role !== 'student' && <Classes />}
          <Panel title="Your last matches"><QueryState query={history}>{(list) => (list.length ? <ul className="recent wide">{list.map((x) => <li key={x.id}><span><strong>{x.subject}</strong><span className="hint block">{x.players.map((p) => `${p.name} ${p.score}`).join(', ')}</span></span><span className="hint">{new Date(x.at).toLocaleDateString()}</span><b>{x.place === 1 ? 'Won' : `Number ${x.place}`}{x.ratingChange ? ` (${x.ratingChange > 0 ? '+' : '−'}${Math.abs(x.ratingChange)})` : ''}</b></li>)}</ul> : <p className="soft">Your finished matches will be listed here.</p>)}</QueryState></Panel></div>
        <FriendsPanel m={m} />
      </div>
    </>
  )
}
