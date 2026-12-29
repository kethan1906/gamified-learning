/** Asking a doubt, as a conversation. On a topic or chapter page the question is read in that context. */
import { useEffect, useRef, useState } from 'react'
import { ArrowUp, BookOpen, RotateCcw } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Doubt } from '../../shared/types'
import { useMe } from '../hooks/useMe'
import { Store, useStore } from '../jeeverse/core/store'
import { api } from '../lib/api'
import RichText from './RichText'
import { Button, Segments } from './ui'
import Logo from './ui/Logo'

type Help = 'answer' | 'steps' | 'hint' | 'simple'
interface Turn { id: number; owner: number; place: string; question: string; help: Help; reply?: Doubt; error?: string }
const HELP: readonly (readonly [Help, string])[] = [['answer', 'Explain'], ['steps', 'Step by step'], ['hint', 'Just a hint'], ['simple', 'Simple words']]
/** The conversation lasts until the page is loaded again. The server answers each question by itself and stores none. */
const talk = new Store<{ turns: Turn[] }>({ turns: [] })
let count = 0

const Answer = ({ d }: { d: Doubt }) => (
  <div className="grid gap-4">
    {d.answer && <><RichText text={d.answer} /><p className="hint">Written by an AI. Check anything important against your textbook.</p></>}
    {!d.answer && <p>{d.sources.length ? 'The AI helper is not available right now. These notes are the closest to your question:' : 'Nothing in the notes matches that. Try the name of the topic, or fewer words.'}</p>}
    {d.sources.length > 0 && <details open={!d.answer} className="caption"><summary className="flex cursor-pointer items-center gap-2 font-semibold"><BookOpen size={17} aria-hidden />{d.sources.length} matching note{d.sources.length === 1 ? '' : 's'} from JEEVERSE</summary><ul className="mt-3 grid gap-3">{d.sources.map((s) => <li key={s.unit + s.text}><Link className="link" to={`/learn/${s.unit}`}>{s.name}</Link><p className="mt-0.5 text-[15.5px]">{s.text}</p></li>)}</ul></details>}
  </div>
)

export default function Doubts({ unit, topic, examples, empty }: { unit?: string; topic?: string; examples?: string[]; empty?: React.ReactNode }) {
  const { user } = useMe(), place = topic ?? unit ?? '', turns = useStore(talk).turns.filter((t) => t.owner === user.id && t.place === place), [text, setText] = useState(''), [help, setHelp] = useState<Help>('answer'), latest = useRef<HTMLDivElement>(null), box = useRef<HTMLTextAreaElement>(null)
  const waiting = turns.some((t) => !t.reply && !t.error), ready = text.trim().length > 4 && !waiting, last = turns.at(-1)
  useEffect(() => { if (last) latest.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }) }, [last?.id, last?.reply]) // eslint-disable-line react-hooks/exhaustive-deps
  const send = (question: string, how = help) => {
    const id = ++count, change = (part: Partial<Turn>) => talk.set((s) => ({ turns: s.turns.map((t) => (t.id === id ? { ...t, ...part } : t)) }))
    talk.set((s) => ({ turns: [...s.turns, { id, owner: user.id, place, question, help: how }] })); setText('')
    api.ask(question, { unit, topic, help: how }).then((reply) => change({ reply }), (e: Error) => change({ error: e.message }))
  }
  return (
    <div className="grid gap-5">
      {turns.length === 0 && empty}
      {turns.length > 0 && <div className="thread" aria-live="polite">{turns.map((t) => (
        <div key={t.id} ref={t === last ? latest : undefined} className="grid scroll-mt-24 gap-4"><p className="ask-me">{t.question}</p>
          <div className="answer"><Logo size={34} />{t.reply ? <Answer d={t.reply} /> : t.error ? <div className="notice grid justify-items-start gap-3" role="alert">{t.error}<Button small onClick={() => { talk.set((s) => ({ turns: s.turns.filter((x) => x.id !== t.id) })); send(t.question, t.help) }}><RotateCcw size={16} aria-hidden />Ask again</Button></div> : <div role="status"><span className="dots" aria-hidden><i /><i /><i /></span><span className="hint ml-3">Reading the notes and writing an answer</span></div>}</div></div>
      ))}</div>}
      {examples && turns.length === 0 && <ul className="grid gap-2 sm:grid-cols-2" aria-label="Example questions">{examples.map((q) => <li key={q}><button type="button" className="mini-next w-full cursor-pointer text-left text-[15px]" onClick={() => { setText(q); box.current?.focus() }}>{q}</button></li>)}</ul>}
      <form className="grid gap-2.5" onSubmit={(e) => { e.preventDefault(); if (ready) send(text.trim()) }}>
        <div className="composer"><label htmlFor={`doubt-${place}`} className="sr-only">Your doubt</label><textarea ref={box} id={`doubt-${place}`} rows={2} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); if (ready) send(text.trim()) } }} placeholder={turns.length ? 'Ask another. Each question is answered on its own.' : 'What is not clear? Write one full question.'} />
          <div className="flex flex-wrap items-center justify-between gap-2 p-1"><Segments label="Kind of help" value={help} options={HELP} onChange={setHelp} /><button type="submit" className="btn btn-primary btn-small btn-icon" aria-label="Send" title="Send" disabled={!ready}><ArrowUp size={20} aria-hidden /></button></div></div>
        <p className="hint">{text.length > 850 ? `${1000 - text.length} characters left. ` : ''}Enter sends, Shift and Enter starts a new line.</p>
      </form>
    </div>
  )
}
