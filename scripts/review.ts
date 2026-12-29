/** Everything a teacher has to check, as JSON. scripts/review.py turns it into a workbook. */
import { CHAPTERS } from '../server/content'
import { FACTS } from '../server/content/facts'
import { TEMPLATES } from '../server/content/templates'
import { TOPIC_LESSONS } from '../server/content/topics'
import { rng } from '../shared/random'
import { CHAPTER_UNIT, classOf, EXAMS, SUBJECT_NAMES, unitById, UNITS } from '../shared/syllabus'

const place = (unit: string) => { const u = unitById.get(unit)!; return { subject: SUBJECT_NAMES[u.subject], chapter: u.name, exam: u.exams.map((e) => EXAMS[e].name).join(', ') } }
process.stdout.write(JSON.stringify({
  topics: UNITS.flatMap((u) => u.topics.map((t) => { const l = TOPIC_LESSONS.get(t.id)!; return { id: t.id, ...place(u.id), class: classOf(t.id), topic: t.name, text: l.text.join('\n\n'), question: l.question, options: l.options.map((o, i) => `${'ABCD'[i]}. ${o}`).join('\n'), answer: `${'ABCD'[l.answer]}. ${l.options[l.answer]}`, why: l.why } })),
  questions: [
    ...CHAPTERS.flatMap((c) => c.questions.map((q) => ({ id: q.id, kind: 'Written', ...place(CHAPTER_UNIT[c.source.id]), level: q.difficulty, prompt: q.prompt, options: q.options.map((o, i) => `${'ABCD'[i]}. ${o}`).join('\n'), answer: q.options[q.correctIndex], why: q.explanation }))),
    ...TEMPLATES.map((t) => { const m = t.make(rng(`${t.id}|review`)); return { id: t.id, kind: 'Calculated: the numbers change each time', ...place(t.unit), level: t.level, prompt: m.prompt, options: 'Wrong options:\n' + [...new Set(m.wrong.map(String))].filter((w) => w !== String(m.answer)).join('\n'), answer: `${m.answer}${m.unit ? ` ${m.unit}` : ''}`, why: m.why } }),
  ],
  facts: FACTS.flatMap((f, n) => f.rows.map((r, i) => ({ id: `f${n}-${i}`, ...place(f.unit), ask: f.ask.replace('{fact}', r[1]).replace('{term}', r[0]), term: r[0], fact: r[1] }))),
}))
