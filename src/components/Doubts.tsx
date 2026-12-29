/** Asking a doubt, as a conversation. On a topic or chapter page the question is read in that context. */
import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowUp, BookOpen, RotateCcw } from 'lucide-react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import type { AskedDoubt, Doubt, Help } from '../../shared/types'
import { api } from '../lib/api'
import RichText from './RichText'
import { Button, Segments, Sure } from './ui'
import Logo from './ui/Logo'

interface Turn { id: string; question: string; help: Help; reply?: Doubt; error?: string }
const HELP: readonly (readonly [Help, string])[] = [['answer', 'Explain'], ['steps', 'Step by step'], ['hint', 'Just a hint'], ['simple', 'Simple words']]
let count = 0

const Answer = ({ d }: { d: Doubt }) => (
  <div className="grid gap-4">
    {d.answer && <><RichText text={d.answer} /><p className="hint">Written by an AI. Check anything important against your textbook.</p></>}
    {!d.answer && <p>{d.sources.length ? 'The AI helper is not available right now. These notes are the closest to your question:' : 'Nothing in the notes matches that. Try the name of the topic, or fewer words.'}</p>}
    {d.sources.length > 0 && <details open={!d.answer} className="caption"><summary className="flex cursor-pointer items-center gap-2 font-semibold"><BookOpen size={17} aria-hidden />{d.sources.length} matching note{d.sources.length === 1 ? '' : 's'} from JEEVERSE</summary><ul className="mt-3 grid gap-3">{d.sources.map((s) => <li key={s.unit + s.text}><Link className="link" to={`/learn/${s.unit}`}>{s.name}</Link><p className="mt-0.5 text-[15.5px]">{s.text}</p></li>)}</ul></details>}
  </div>
)

export default function Doubts({ unit, topic, examples, empty }: { unit?: string; topic?: string; examples?: string[]; empty?: React.ReactNode }) {
  const place = topic ?? unit ?? '', client = useQueryClient(), key = ['doubts', place], past = useQuery({ queryKey: key, queryFn: () => api.doubts(place), staleTime: Infinity })
  // Questions of this visit that have no answer yet, or that failed. Answered ones join the saved conversation.
  const [open, setOpen] = useState<Turn[]>([]), turns: Turn[] = [...(past.data ?? []).map((d) => ({ id: `s${d.id}`, question: d.question, help: d.help, reply: d })), ...open], asked = useRef(false)
  const [text, setText] = useState(''), [help, setHelp] = useState<Help>('answer'), latest = useRef<HTMLDivElement>(null), box = useRef<HTMLTextAreaElement>(null)
  const waiting = open.some((t) => !t.error), ready = text.trim().length > 1 && !waiting && !past.isPending, last = turns.at(-1)
  // Only after a question of this visit: opening the page must not jump to an old answer.
  useEffect(() => { if (last && asked.current) latest.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }) }, [last?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const forget = useMutation({ mutationFn: () => api.forgetDoubts(place), onSuccess: () => { client.setQueryData(key, []); setOpen([]) }, onError: (e) => toast.error(e.message) })
  const send = (question: string, how = help) => {
    const id = `n${++count}`; asked.current = true
    setOpen((o) => [...o, { id, question, help: how }]); setText('')
    api.ask(question, { unit, topic, help: how }).then((d) => { client.setQueryData<AskedDoubt[]>(key, (old = []) => [...old, d]); setOpen((o) => o.filter((t) => t.id !== id)) }, (e: Error) => setOpen((o) => o.map((t) => (t.id === id ? { ...t, error: e.message } : t))))
  }
  return (
    <div className="grid gap-5">
      {turns.length === 0 && empty}
      {turns.length > 0 && <div className="thread" aria-live="polite">{turns.map((t) => (
        <div key={t.id} ref={t === last ? latest : undefined} className="grid scroll-mt-24 gap-4"><p className="ask-me">{t.question}</p>
          <div className="answer"><Logo size={34} />{t.reply ? <Answer d={t.reply} /> : t.error ? <div className="notice grid justify-items-start gap-3" role="alert">{t.error}<Button small onClick={() => { setOpen((o) => o.filter((x) => x.id !== t.id)); send(t.question, t.help) }}><RotateCcw size={16} aria-hidden />Ask again</Button></div> : <div role="status"><span className="dots" aria-hidden><i /><i /><i /></span><span className="hint ml-3">Reading the notes and writing an answer</span></div>}</div></div>
      ))}</div>}
      {examples && turns.length === 0 && <ul className="grid gap-2 sm:grid-cols-2" aria-label="Example questions">{examples.map((q) => <li key={q}><button type="button" className="mini-next w-full cursor-pointer text-left text-[15px]" onClick={() => { setText(q); box.current?.focus() }}>{q}</button></li>)}</ul>}
      <form className="grid gap-2.5" onSubmit={(e) => { e.preventDefault(); if (ready) send(text.trim()) }}>
        <div className="composer"><label htmlFor={`doubt-${place}`} className="sr-only">Your doubt</label><textarea ref={box} id={`doubt-${place}`} rows={2} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); if (ready) send(text.trim()) } }} placeholder={turns.length ? 'Ask another, or follow up on the last answer.' : 'What is not clear? Write one full question.'} />
          <div className="flex flex-wrap items-center justify-between gap-2 p-1"><Segments label="Kind of help" value={help} options={HELP} onChange={setHelp} /><button type="submit" className="btn btn-primary btn-small btn-icon" aria-label="Send" title="Send" disabled={!ready}><ArrowUp size={20} aria-hidden /></button></div></div>
        <div className="flex flex-wrap items-center justify-between gap-3"><p className="hint flex-1">{text.length > 850 ? `${1000 - text.length} characters left. ` : ''}Enter sends, Shift and Enter starts a new line. Your questions are saved to your account, so you can read them again.</p>{past.data && past.data.length > 0 && <Sure text="Clear" title="Clear this conversation?" action="Clear" work={() => forget.mutate()}><p>The questions and answers on this page are deleted from your account.</p></Sure>}</div>
      </form>
    </div>
  )
}
