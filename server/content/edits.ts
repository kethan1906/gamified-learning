/** Loads what admins changed from the database and lays it over the built-in material: at the start, and after every change. */
import { NOTHING, setContent, type SiteContent } from '../../shared/content'
import type { Exam, SubjectId } from '../../shared/syllabus'
import type { Db } from '../db'
import { editQuestions, type QuestionEdit } from '.'
import { switchOff } from './bank'
import { TOPIC_LESSONS, type TopicLesson } from './topics'

interface TopicTextRow { topic: string; goals: string; body: string; question: string | null; options: string | null; answer: number | null; why: string | null }
const BUILT_IN = new Set(TOPIC_LESSONS.keys())

export const loadContent = async (db: Db) => {
  const games = await db.all<{ game: string; live: number; name: string | null; tagline: string | null; how: string | null; category: number | null; levels_off: string | null }>('SELECT * FROM game_settings ORDER BY game')
  const units = await db.all<{ id: string; subject: SubjectId; name: string; exams: string; live: number; added: number }>('SELECT * FROM unit_edits ORDER BY added, edited_at, id')
  const topics = await db.all<{ id: string; unit: string; name: string; live: number; added: number; class_level: 11 | 12 | null }>('SELECT * FROM topic_names ORDER BY added, id')
  // Topics that were added have no lesson in the code. Theirs comes whole from the database.
  const lessons = new Map<string, TopicLesson>()
  for (const t of topics) if (t.added) {
    const l = await db.get<TopicTextRow>('SELECT * FROM topic_edits WHERE topic = ?', t.id)
    if (l?.question && l.options) lessons.set(t.id, { goals: JSON.parse(l.goals) as string[], text: JSON.parse(l.body) as string[], question: l.question, options: JSON.parse(l.options) as string[], answer: l.answer ?? 0, why: l.why ?? '' })
  }
  const own = await db.all<{ key: string; live: number; prompt: string | null; options: string | null; answer: number | null; explanation: string | null; difficulty: QuestionEdit['difficulty'] | null }>('SELECT * FROM builtin_questions')
  const next: SiteContent = {
    subjects: await db.all<{ id: SubjectId; name: string }>('SELECT subject AS id, name FROM subject_edits'),
    units: units.map((u) => ({ id: u.id, subject: u.subject, name: u.name, exams: JSON.parse(u.exams) as Exam[], hidden: u.live === 0, added: u.added === 1 })),
    topics: topics.map((t) => ({ id: t.id, unit: t.unit, name: t.name, hidden: t.live === 0, added: t.added === 1, classLevel: t.class_level })),
    games: games.map((g) => ({ id: g.game, name: g.name, tagline: g.tagline, how: g.how ? JSON.parse(g.how) as string[] : null, hidden: g.live === 0, category: g.category, levelsOff: g.levels_off ? JSON.parse(g.levels_off) as string[] : [] })),
    categories: await db.all('SELECT id, name FROM game_categories ORDER BY name'),
  }
  // Everything is read. From here on nothing waits, so no request sees half of a change.
  setContent(next)
  for (const id of [...TOPIC_LESSONS.keys()]) if (!BUILT_IN.has(id)) TOPIC_LESSONS.delete(id)
  for (const [id, l] of lessons) TOPIC_LESSONS.set(id, l)
  editQuestions(own.filter((q) => q.prompt !== null).map((q) => ({ key: q.key, difficulty: q.difficulty!, prompt: q.prompt!, options: JSON.parse(q.options!) as string[], answer: q.answer!, explanation: q.explanation! })))
  switchOff(new Set(own.filter((q) => q.live === 0).map((q) => q.key)))
}
/** Back to what is in the code. Tests use it, because the lists are shared by everything in one process. */
export const forgetContent = () => { setContent(NOTHING); editQuestions([]); switchOff(new Set()); for (const id of [...TOPIC_LESSONS.keys()]) if (!BUILT_IN.has(id)) TOPIC_LESSONS.delete(id) }
