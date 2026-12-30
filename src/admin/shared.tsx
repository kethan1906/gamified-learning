/** Pieces that several admin pages use. */
import { SUBJECT_NAMES, UNITS } from '../../shared/syllabus'

export const lines = (text: string) => text.split('\n').map((l) => l.trim()).filter(Boolean)
export const ChapterSelect = ({ value, onChange }: { value: string; onChange: (id: string) => void }) => <label className="grid gap-1.5"><span className="panel-title">Chapter</span><select className="input max-w-xl" value={value} onChange={(e) => onChange(e.target.value)}>{(['physics', 'chemistry', 'mathematics', 'biology'] as const).map((s) => <optgroup key={s} label={SUBJECT_NAMES[s]}>{UNITS.filter((u) => u.subject === s).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</optgroup>)}</select></label>

/** Four options, one of them right. Used for questions and for the check of a topic. */
export const Options = ({ value, answer, name, onChange }: { value: string[]; answer: number; name: string; onChange: (options: string[], answer: number) => void }) => <fieldset className="grid gap-2"><legend className="mb-1 font-bold">Options. Mark the right one.</legend>{value.map((o, i) => <div key={i} className="flex items-center gap-3"><input type="radio" name={name} aria-label={`Option ${i + 1} is right`} checked={answer === i} onChange={() => onChange(value, i)} /><input className="input" aria-label={`Option ${i + 1}`} value={o} onChange={(e) => onChange(value.map((x, k) => (k === i ? e.target.value : x)), answer)} /></div>)}</fieldset>
