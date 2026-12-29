import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { Button } from './ui'

const HELP = [['answer', 'Explain it'], ['steps', 'Solve step by step'], ['hint', 'Just a hint'], ['simple', 'In simple words']] as const
/** Ask about anything. On a topic or unit page the question is read in that context. */
export default function Doubts({ unit, topic }: { unit?: string; topic?: string }) {
  const [text, setText] = useState(''), [help, setHelp] = useState<string>('answer'), ask = useMutation({ mutationFn: () => api.ask(text, { unit, topic, help }) }), d = ask.data
  return (
    <div className="grid gap-4">
      <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); if (text.trim().length > 4) ask.mutate() }}>
        <label htmlFor="doubt" className="font-bold">What is not clear?</label>
        <textarea id="doubt" className="input" rows={3} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} placeholder="For example: why does the period of a pendulum not depend on its mass?" />
        <div className="flex flex-wrap gap-2" role="group" aria-label="Kind of help">{HELP.map(([k, label]) => <button key={k} type="button" className="toggle" aria-pressed={help === k} onClick={() => setHelp(k)}>{label}</button>)}</div>
        <Button type="submit" variant="primary" className="justify-self-start" busy={ask.isPending} disabled={text.trim().length < 5}>{ask.isPending ? 'Looking...' : 'Ask'}</Button>
      </form>
      {ask.isError && <p className="notice" role="alert">{ask.error.message}</p>}
      {d && <div className="grid gap-3" aria-live="polite">
        {d.answer && <div className="explain whitespace-pre-line">{d.answer}<p className="hint mt-3">Written by an AI from the notes below. Check it against your textbook.</p></div>}
        {!d.answer && d.sources.length > 0 && <p>The AI helper is not available, so nobody has written an answer. These notes are the closest to your question:</p>}
        {d.sources.length === 0 && !d.answer && <p className="soft">Nothing in the notes matches that. Try the name of the topic.</p>}
        <ul className="grid gap-2">{d.sources.map((s) => <li key={s.unit + s.text} className="caption"><Link className="link" to={`/learn/${s.unit}`}>{s.name}</Link><p>{s.text}</p></li>)}</ul>
      </div>}
    </div>
  )
}
