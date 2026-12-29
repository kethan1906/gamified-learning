/** Search over every page, chapter, topic and game. Opens with Ctrl K, with /, or with the button in the top bar. */
import { useEffect, useMemo, useRef, useState } from 'react'
import clsx from 'clsx'
import { BookOpen, FileText, Gamepad2, LayoutGrid, Search } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { ACTION_LIST, TOPIC_LIST } from '../../../shared/games/catalogue'
import { SUBJECT_NAMES, topicById, UNITS, type Exam } from '../../../shared/syllabus'
import { useMe } from '../../hooks/useMe'
import { NAV } from './nav'

interface Hit { to: string; name: string; about: string; icon: typeof Search; words: string; rank: number }
const build = (exam: Exam, admin: boolean): Hit[] => {
  const hit = (to: string, name: string, about: string, icon: typeof Search, rank: number, more = ''): Hit => ({ to, name, about, icon, rank, words: `${name} ${about} ${more}`.toLowerCase() }), mine = (exams: readonly Exam[]) => (exams.includes(exam) ? 0 : 0.5)
  return [
    ...NAV.flatMap((g) => g.places.map((p) => hit(p.to, p.label, 'Page', LayoutGrid, 0))), hit('/profile', 'Profile', 'Page', LayoutGrid, 0, 'badges avatar history'), hit('/settings', 'Settings', 'Page', LayoutGrid, 0, 'password theme dark goal'), hit('/break', 'Take a break', 'Page', LayoutGrid, 0, 'sudoku'), ...(admin ? [hit('/admin', 'Admin', 'Page', LayoutGrid, 0)] : []),
    ...UNITS.map((u) => hit(`/learn/${u.id}`, u.name, `Chapter in ${SUBJECT_NAMES[u.subject].toLowerCase()}`, BookOpen, 1 + mine(u.exams))),
    ...UNITS.flatMap((u) => u.topics.map((t) => hit(`/topic/${t.id}`, t.name, `Topic in ${u.name}`, FileText, 1 + mine(u.exams)))),
    ...[...TOPIC_LIST, ...ACTION_LIST].map((g) => { const at = topicById.get(g.topic)!; return hit(`/play/${g.id}`, g.name, `Game: ${at.topic.name}`, Gamepad2, 2 + mine(at.unit.exams)) }),
  ]
}
export const search = (hits: Hit[], text: string) => {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return hits.filter((h) => h.rank === 0)
  const score = (h: Hit) => { const n = h.name.toLowerCase(); return h.rank + (n.startsWith(words[0]) ? 0 : n.includes(words[0]) ? 3 : 6) }
  return hits.filter((h) => words.every((w) => h.words.includes(w))).sort((a, b) => score(a) - score(b) || a.name.localeCompare(b.name)).slice(0, 12)
}

export default function FindAnything() {
  const { user } = useMe(), navigate = useNavigate(), box = useRef<HTMLDialogElement>(null), list = useRef<HTMLUListElement>(null), [text, setText] = useState(''), [at, setAt] = useState(0), hits = useMemo(() => build(user.exam, user.role === 'admin'), [user.exam, user.role]), found = useMemo(() => search(hits, text), [hits, text])
  const open = () => { setText(''); setAt(0); if (!box.current?.open) box.current?.showModal() }, close = () => box.current?.close(), go = (h?: Hit) => { if (h) { close(); navigate(h.to) } }
  useEffect(() => {
    const f = (e: KeyboardEvent) => { const typing = e.target instanceof HTMLElement && (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable); if (((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') || (e.key === '/' && !typing && !document.querySelector('dialog[open]'))) { e.preventDefault(); open() } }
    addEventListener('keydown', f); return () => removeEventListener('keydown', f)
  }, [])
  const step = (by: number) => { const next = (at + by + found.length) % Math.max(1, found.length); setAt(next); list.current?.children[next]?.scrollIntoView({ block: 'nearest' }) }
  return (
    <>
      <button type="button" className="find-button max-lg:hidden" onClick={open}><Search size={17} aria-hidden /><span className="flex-1 text-left">Find a topic, a game or a page</span><kbd>Ctrl K</kbd></button>
      <button type="button" className="chip !w-10 justify-center !px-0 lg:hidden" aria-label="Search" onClick={open}><Search size={18} aria-hidden /></button>
      <dialog ref={box} className="find" aria-label="Search" onClick={(e) => { if (e.target === e.currentTarget) close() }}>
        <form onSubmit={(e) => { e.preventDefault(); go(found[at]) }}>
          <label className="find-field"><Search size={19} aria-hidden /><input type="search" autoFocus role="combobox" aria-expanded aria-controls="find-list" aria-activedescendant={found[at] ? `find-${at}` : undefined} aria-label="Find a topic, a game or a page" placeholder="Find a topic, a game or a page" autoComplete="off" enterKeyHint="go" value={text} onChange={(e) => { setText(e.target.value); setAt(0) }} onKeyDown={(e) => { if (e.key === 'ArrowDown') { e.preventDefault(); step(1) } else if (e.key === 'ArrowUp') { e.preventDefault(); step(-1) } else if (e.key === 'Escape') { e.preventDefault(); close() } }} /><button type="button" className="btn btn-small" onClick={close}>Close</button></label>
          <ul ref={list} id="find-list" role="listbox" aria-label="Results">{found.map((h, i) => { const Icon = h.icon; return <li key={h.to} id={`find-${i}`} role="option" aria-selected={i === at} className={clsx('find-row', i === at && 'on')} onPointerMove={() => setAt(i)} onClick={() => go(h)}><Icon size={19} aria-hidden /><span className="min-w-0"><strong>{h.name}</strong><span>{h.about}</span></span></li> })}</ul>
          {!found.length && <p className="soft px-5 pb-5">Nothing matches. Try one word, such as “lens” or “buffer”.</p>}
        </form>
      </dialog>
    </>
  )
}
