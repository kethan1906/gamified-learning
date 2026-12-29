/**
 * Taking quizzes and earning rewards.
 *
 * Answers are checked here, never in the browser: a question's correct option is only sent back after it
 * has been answered. XP is paid once per question, so repeating a quiz is practice, not farming.
 */
import { BADGES, DAILY_BONUS, levelFor, XP, type BadgeId } from '../shared/progression'
import type { AnswerResult, Attempt, Progress, QuizKind, QuizResult, Stats } from '../shared/types'
import { CHAPTER_UNIT } from '../shared/syllabus'
import { CHAPTERS, getQuestion, getQuiz, SUBJECTS, subjectName, type Quiz } from './content'
import { localDay, streakFrom } from './days'
import type { Db } from './db'
import { HttpError } from './http'

const RESUME_HOURS = 24
const EXAM_READY_SHARE = 0.75

interface AttemptRow { id: number; quiz_id: string; kind: QuizKind; total: number; score: number | null; xp: number | null; completed_at: string | null }
interface AnswerRow { question_id: string; choice: number; correct: number; xp: number }

const toResult = (row: AnswerRow): AnswerResult => {
  const question = getQuestion(row.question_id)!
  return { choice: row.choice, correct: row.correct === 1, xp: row.xp, correctIndex: question.correctIndex, explanation: question.explanation }
}

export const createQuizService = (db: Db, now: () => Date = () => new Date()) => {
  const answersOf = async (attemptId: number) => db.all<AnswerRow>('SELECT question_id, choice, correct, xp FROM answers WHERE attempt_id = ?', attemptId)
  const count = async (sql: string, ...params: (string | number)[]) => (await db.get<{ n: number }>(sql, ...params))!.n
  const totalXp = async (userId: number) => await count('SELECT COALESCE(SUM(xp), 0) AS n FROM attempts WHERE user_id = ? AND completed_at IS NOT NULL', userId) + await count('SELECT COALESCE(SUM(xp), 0) AS n FROM xp_events WHERE user_id = ?', userId)
  /** Any finished quiz, test, game level or match counts as a day of study. */
  const streakOf = async (userId: number, today: string) => streakFrom(
    (await db.all<{ day: string }>('SELECT day FROM attempts WHERE user_id = ? AND day IS NOT NULL UNION SELECT day FROM xp_events WHERE user_id = ?', userId, userId)).map((r) => r.day), today,
  )

  const notify = async (userId: number, title: string, message: string, link: string) => {
    await db.run('INSERT INTO notifications (user_id, title, message, link, created_at) VALUES (?, ?, ?, ?, ?)', userId, title, message, link, now().toISOString())
  }

  const findOwn = async (userId: number, attemptId: number) => {
    const attempt = await db.get<AttemptRow>('SELECT * FROM attempts WHERE id = ? AND user_id = ?', attemptId, userId)
    if (!attempt) throw new HttpError(404, 'Quiz attempt not found.')
    return { attempt, quiz: getQuiz(attempt.quiz_id)! }
  }

  /** Which badges the user qualifies for after finishing a quiz. */
  const qualifies = (userId: number, streak: number): Record<BadgeId, () => Promise<boolean>> => {
    const finished = (extra = '') => count(`SELECT COUNT(*) AS n FROM attempts WHERE user_id = ? AND completed_at IS NOT NULL ${extra}`, userId)
    return {
      'first-steps': async () => await finished() >= 1,
      'quick-learner': async () => await finished() >= 5,
      'master-mind': async () => await finished("AND kind = 'chapter' AND score = total") >= 1,
      'all-rounder': async () => {
        const quizzes = await db.all<{ quiz_id: string }>("SELECT DISTINCT quiz_id FROM attempts WHERE user_id = ? AND kind = 'chapter' AND completed_at IS NOT NULL", userId)
        return new Set(quizzes.map((q) => getQuiz(q.quiz_id)?.subjectId)).size >= SUBJECTS.length
      },
      'exam-ready': async () => await finished(`AND kind = 'paper' AND score >= total * ${EXAM_READY_SHARE}`) >= 1,
      'on-fire': async () => streak >= 3,
      'week-warrior': async () => streak >= 7,
      'daily-hero': async () => await finished("AND kind = 'daily'") >= 5,
      'player-one': async () => await count('SELECT COUNT(DISTINCT level) AS n FROM plays WHERE user_id = ? AND solved = 1', userId) >= 1,
      'map-maker': async () => await count('SELECT COUNT(DISTINCT game) AS n FROM plays WHERE user_id = ? AND solved = 1', userId) >= 6,
      rival: async () => await count('SELECT COUNT(*) AS n FROM match_players p JOIN matches m ON m.id = p.match_id WHERE p.user_id = ? AND p.place = 1 AND p.score > 0 AND (SELECT COUNT(*) FROM match_players x WHERE x.match_id = p.match_id) > 1', userId) >= 1,
      'cup-runner': async () => await count('SELECT COUNT(*) AS n FROM cup_entries WHERE user_id = ? AND score >= 80', userId) >= 5,
    }
  }

  const awardBadges = async (userId: number, streak: number): Promise<BadgeId[]> => {
    const owned = new Set((await db.all<{ badge_id: string }>('SELECT badge_id FROM badges WHERE user_id = ?', userId)).map((b) => b.badge_id))
    const checks = qualifies(userId, streak), earned: BadgeId[] = []
    for (const b of BADGES) {
      if (owned.has(b.id) || !(await checks[b.id]())) continue
      if (!(await db.run('INSERT INTO badges (user_id, badge_id, earned_at) VALUES (?, ?, ?) ON CONFLICT DO NOTHING', userId, b.id, now().toISOString()))) continue
      await notify(userId, `Badge earned: ${b.name}`, `${b.how}.`, '/profile')
      earned.push(b.id)
    }
    return earned
  }

  const finish = async (userId: number, attempt: AttemptRow, quiz: Quiz, timeZone: string): Promise<QuizResult> => {
    const answers = await answersOf(attempt.id)
    const score = answers.filter((a) => a.correct).length
    const bonus = quiz.kind === 'daily' ? DAILY_BONUS : 0
    const xp = answers.reduce((sum, a) => sum + a.xp, 0) + bonus
    const before = levelFor(await totalXp(userId))
    const today = localDay(now(), timeZone)
    await db.run('UPDATE attempts SET score = ?, xp = ?, day = ?, completed_at = ? WHERE id = ?', score, xp, today, now().toISOString(), attempt.id)

    const after = levelFor(await totalXp(userId))
    const levelUp = after.level > before.level ? after.name : null
    if (levelUp) await notify(userId, `Level up: ${levelUp}`, `You reached level ${after.level}.`, '/profile')
    const streak = await streakOf(userId, today)
    return { score, total: attempt.total, xp, bonus, streak, levelUp, newBadges: await awardBadges(userId, streak) }
  }

  return {
    /** Start a quiz, or return to an unfinished attempt from the last day. */
    async start(userId: number, quizId: string, timeZone: string): Promise<Attempt> {
      const today = localDay(now(), timeZone)
      const id = quizId === 'daily' ? `daily-${today}` : quizId
      const quiz = getQuiz(id)
      if (!quiz || (quiz.kind === 'daily' && id !== `daily-${today}`)) throw new HttpError(404, 'Quiz not found.')
      if (quiz.kind === 'daily' && await db.get('SELECT 1 AS n FROM attempts WHERE user_id = ? AND quiz_id = ? AND completed_at IS NOT NULL', userId, id)) {
        throw new HttpError(409, "You have finished today's mission. Come back tomorrow.")
      }
      const since = new Date(now().getTime() - RESUME_HOURS * 3_600_000).toISOString()
      const open = await db.get<{ id: number }>(
        'SELECT id FROM attempts WHERE user_id = ? AND quiz_id = ? AND completed_at IS NULL AND started_at > ? ORDER BY id DESC', userId, id, since,
      )
      const attemptId = open?.id ?? await db.insert(
        'INSERT INTO attempts (user_id, quiz_id, kind, total, started_at) VALUES (?, ?, ?, ?, ?)', userId, id, quiz.kind, quiz.questions.length, now().toISOString(),
      )
      return {
        id: attemptId, title: quiz.title, kind: quiz.kind, subjectId: quiz.subjectId,
        questions: quiz.questions.map((q) => ({ id: q.id, difficulty: q.difficulty, prompt: q.prompt, options: q.options, subject: subjectName(q.subjectId) })),
        answers: Object.fromEntries((await answersOf(attemptId)).map((a) => [a.question_id, toResult(a)])),
      }
    },

    /** Check one answer. The last one also finishes the quiz and pays out. */
    answer(userId: number, attemptId: number, questionId: string, choice: number, timeZone: string): Promise<{ answer: AnswerResult; result: QuizResult | null }> {
      return db.transaction(async () => {
        await db.lock(userId)
        const { attempt, quiz } = await findOwn(userId, attemptId)
        if (attempt.completed_at) throw new HttpError(409, 'This quiz is already finished.')
        const question = quiz.questions.find((q) => q.id === questionId)
        if (!question || choice >= question.options.length) throw new HttpError(400, 'That is not an answer to this quiz.')
        const given = await answersOf(attemptId)
        if (given.some((a) => a.question_id === questionId)) throw new HttpError(409, 'You have already answered this question.')

        const correct = choice === question.correctIndex
        const firstTime = correct && await db.run('INSERT INTO mastered (user_id, question_id) VALUES (?, ?) ON CONFLICT DO NOTHING', userId, questionId) === 1
        const row: AnswerRow = { question_id: questionId, choice, correct: correct ? 1 : 0, xp: firstTime ? XP[question.difficulty] : 0 }
        await db.run('INSERT INTO answers (attempt_id, question_id, choice, correct, xp) VALUES (?, ?, ?, ?, ?)', attemptId, questionId, choice, row.correct, row.xp)
        const chapter = CHAPTERS.find((c) => c.questions.includes(question))!.source.id
        await db.run('INSERT INTO evidence (user_id, unit, source, ref, score, weight, day, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', userId, CHAPTER_UNIT[chapter], 'quiz', questionId, row.correct, 1, localDay(now(), timeZone), now().toISOString())
        const isLast = given.length + 1 === quiz.questions.length
        return { answer: toResult(row), result: isLast ? await finish(userId, attempt, quiz, timeZone) : null }
      })
    },

    async stats(userId: number, timeZone: string): Promise<Stats> {
      const today = localDay(now(), timeZone)
      const totals = (await db.get<{ quizzes: number; average: number | null }>(
        'SELECT COUNT(*) AS quizzes, AVG(100.0 * score / total) AS average FROM attempts WHERE user_id = ? AND completed_at IS NOT NULL', userId,
      ))!
      return {
        xp: await totalXp(userId), quizzes: totals.quizzes, averageScore: totals.average === null ? null : Math.round(totals.average),
        streak: await streakOf(userId, today),
        dailyDone: Boolean(await db.get('SELECT 1 AS n FROM attempts WHERE user_id = ? AND quiz_id = ? AND completed_at IS NOT NULL', userId, `daily-${today}`)),
        badges: await db.all<{ id: BadgeId; earnedAt: string }>('SELECT badge_id AS id, earned_at AS "earnedAt" FROM badges WHERE user_id = ? ORDER BY earned_at', userId),
      }
    },

    async bestScores(userId: number): Promise<Map<string, number>> {
      const rows = await db.all<{ quiz_id: string; best: number }>(
        "SELECT quiz_id, MAX(score) AS best FROM attempts WHERE user_id = ? AND kind <> 'daily' AND completed_at IS NOT NULL GROUP BY quiz_id", userId,
      )
      return new Map(rows.map((r) => [r.quiz_id, r.best]))
    },

    async progress(userId: number): Promise<Progress> {
      const history = await db.all<AttemptRow>('SELECT * FROM attempts WHERE user_id = ? AND completed_at IS NOT NULL ORDER BY completed_at DESC, id DESC LIMIT 20', userId)
      const bySubject = new Map(SUBJECTS.map((s) => [s.id, { subject: s.name, answered: 0, correct: 0 }]))
      ;(await db.all<{ question_id: string; correct: number }>('SELECT a.question_id, a.correct FROM answers a JOIN attempts t ON t.id = a.attempt_id WHERE t.user_id = ?', userId)).forEach((a) => {
        const entry = bySubject.get(getQuestion(a.question_id)?.subjectId ?? '')
        if (!entry) return
        entry.answered += 1
        entry.correct += a.correct
      })
      return {
        history: history.map((a) => ({ id: a.id, title: getQuiz(a.quiz_id)?.title ?? 'Quiz', score: a.score!, total: a.total, xp: a.xp!, completedAt: a.completed_at! })),
        accuracy: [...bySubject.values()],
      }
    },

    /** Clears learning progress and rewards. The account and game records stay. */
    reset(userId: number) {
      return db.transaction(async () => {
        for (const table of ['attempts', 'mastered', 'badges', 'notifications', 'mission_runs', 'mission_questions', 'xp_events', 'coin_spends', 'plays', 'evidence', 'papers', 'saved_questions', 'cup_entries', 'topic_progress', 'topic_visits', 'doubts']) await db.run(`DELETE FROM ${table} WHERE user_id = ?`, userId)
        await db.run("UPDATE users SET avatar = 'sun:none' WHERE id = ?", userId)
      })
    },
    totalXp, streakOf, awardBadges, notify,
  }
}
export type QuizService = ReturnType<typeof createQuizService>
