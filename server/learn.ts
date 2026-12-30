/** Topic games, mastery, the dashboard, the weekly cup and lessons. */
import { finalScore, gameById, legalMove, levelXp, LIVE, REVEAL_AFTER, seededLevel, TOPIC_GAMES, type Level, type TopicGame } from '../shared/games'
import { levelOff } from '../shared/content'
import { infoById } from '../shared/games/catalogue'
import { rng } from '../shared/random'
import { CHAPTER_UNIT, EXAMS, topicById, UNITS, topicOpen, unitById, unitOpen, unitsFor } from '../shared/syllabus'
import type { Cup, Dashboard, GameProgress, Learning, Mission, MoveResult, PlayState, TopicCheck, TopicDetail, TopicText, UnitDetail, UnitProgress } from '../shared/types'
import { CHAPTERS } from './content'
import { available } from './content/bank'
import { LESSONS } from './content/lessons'
import { TOPIC_LESSONS } from './content/topics'
import type { UserRow } from './auth'
import { localDay, previousDay } from './days'
import type { Db } from './db'
import { HttpError } from './http'
import type { QuizService } from './quizService'
import { masteryOf, type Rewards } from './rewards'

const CUP_ROUNDS = 5
/** How many games the cup draws from, and since which week. A new batch of games starts in a later week, so that a running cup never changes. */
const POOLS = [[0, 12], [2975, 24], [2978, 42], [2981, 133]] as const
const CUP_TRIES = 3
interface PlayRow { id: number; user_id: number; game: string; level: string; tries: number; hints: number; score: number; solved: number }
const state = (p: PlayRow): PlayState => ({ id: p.id, tries: p.tries, hints: p.hints, score: p.score, solved: p.solved === 1 })

/** Weeks run Monday to Sunday in India, where the exams are. */
export const cupOf = (at: Date) => {
  const india = new Date(at.getTime() + 5.5 * 3_600_000), monday = Math.floor((india.getTime() / 86_400_000 + 3) / 7)
  const start = new Date((monday * 7 - 3) * 86_400_000), id = start.toISOString().slice(0, 10), pool = POOLS.findLast(([since]) => monday >= since)![1], game = TOPIC_GAMES[monday % pool]
  return { id, game, endsAt: new Date(start.getTime() + 7 * 86_400_000 - 5.5 * 3_600_000).toISOString() }
}
export const cupLevel = (cup: { id: string; game: TopicGame }, round: number) => seededLevel(cup.game, `cup|${cup.id}|${round}`, ([1, 1, 2, 2, 3] as const)[round])

export const createLearning = (db: Db, quizzes: QuizService, rewards: Rewards, now: () => Date) => {
  const today = (zone: string) => localDay(now(), zone)
  const hidden = async () => (await db.all<{ game: string }>('SELECT game FROM game_settings WHERE live = 0')).map((g) => g.game)

  const units = async (userId: number): Promise<UnitProgress[]> => {
    const rows = await db.all<{ unit: string; score: number; weight: number }>('SELECT unit, score, weight FROM evidence WHERE user_id = ? ORDER BY id', userId)
    const by = new Map<string, typeof rows>()
    for (const r of rows) by.set(r.unit, [...(by.get(r.unit) ?? []), r])
    return UNITS.map((u) => ({ id: u.id, mastery: masteryOf(by.get(u.id) ?? []), answers: by.get(u.id)?.length ?? 0 }))
  }
  const games = async (userId: number): Promise<GameProgress[]> => {
    const rows = await db.all<{ game: string; level: string; best: number; solved: number; plays: number }>('SELECT game, level, MAX(score) AS best, MAX(solved) AS solved, COUNT(*) AS plays FROM plays WHERE user_id = ? AND tries > 0 GROUP BY game, level', userId)
    const by = new Map<string, GameProgress>()
    for (const r of rows) { const g = by.get(r.game) ?? { game: r.game, levels: {} }; g.levels[r.level] = { best: r.best, solved: r.solved === 1, plays: r.plays }; by.set(r.game, g) }
    return [...by.values()]
  }
  /** Lessons written in the admin pages replace the built-in ones. */
  const lesson = async (unit: string) => {
    const edit = await db.get<{ notes: string; formulas: string; video: string | null }>('SELECT notes, formulas, video FROM lesson_edits WHERE unit = ?', unit)
    if (edit) return { notes: JSON.parse(edit.notes) as string[], formulas: JSON.parse(edit.formulas) as string[], video: edit.video }
    const chapter = CHAPTERS.find((c) => CHAPTER_UNIT[c.source.id] === unit)?.source
    return { notes: chapter?.notes ?? LESSONS[unit]?.notes ?? [], formulas: chapter?.formulas ?? LESSONS[unit]?.formulas ?? [], video: null }
  }

  /** Topic lessons written in the admin pages replace the built-in text. */
  const topicText = async (id: string): Promise<TopicText> => {
    const edit = await db.get<{ goals: string; body: string; question: string | null; options: string | null; answer: number | null; why: string | null }>('SELECT goals, body, question, options, answer, why FROM topic_edits WHERE topic = ?', id), l = TOPIC_LESSONS.get(id)!
    if (!edit) return l
    const own = edit.question !== null && edit.options !== null
    return { goals: JSON.parse(edit.goals) as string[], text: JSON.parse(edit.body) as string[], question: own ? edit.question! : l.question, options: own ? JSON.parse(edit.options!) as string[] : l.options, answer: own ? edit.answer! : l.answer, why: own ? edit.why! : l.why }
  }

  const findPlay = async (userId: number, id: number) => {
    const row = await db.get<PlayRow>('SELECT * FROM plays WHERE id = ? AND user_id = ?', id, userId)
    if (!row) throw new HttpError(404, 'That game is over. Start it again.')
    return row
  }

  const missions = async (userId: number, day: string): Promise<{ daily: Mission[]; weekly: Mission[] }> => {
    const count = async (sql: string, ...p: (string | number)[]) => (await db.get<{ n: number }>(sql, ...p))!.n
    const week = Array.from({ length: 7 }, (_, i) => i).reduce((d) => previousDay(d), day)
    const answers = (from: string) => count("SELECT COUNT(*) AS n FROM evidence WHERE user_id = ? AND day > ? AND score = 1 AND source <> 'game'", userId, from)
    const levels = (from: string) => count("SELECT COUNT(DISTINCT ref) AS n FROM evidence WHERE user_id = ? AND day > ? AND source = 'game'", userId, from)
    const at = previousDay(day), n = Math.floor(Date.parse(day) / 86_400_000)
    const pool: Mission[] = [
      { id: 'answers', text: 'Get 10 questions right', have: await answers(at), goal: 10 }, { id: 'levels', text: 'Solve 2 game levels', have: await levels(at), goal: 2 },
      { id: 'units', text: 'Study 2 different units', have: await count('SELECT COUNT(DISTINCT unit) AS n FROM evidence WHERE user_id = ? AND day > ?', userId, at), goal: 2 },
      { id: 'revise', text: 'Revise 5 old mistakes', have: await count("SELECT COUNT(*) AS n FROM evidence WHERE user_id = ? AND day > ? AND source = 'revision'", userId, at), goal: 5 },
    ]
    const clip = (m: Mission) => ({ ...m, have: Math.min(m.have, m.goal) })
    return {
      daily: [pool[n % 4], pool[(n + 1) % 4], pool[(n + 2) % 4]].map(clip),
      weekly: [
        { id: 'w-answers', text: 'Get 60 questions right', have: await answers(week), goal: 60 }, { id: 'w-levels', text: 'Solve 8 game levels', have: await levels(week), goal: 8 },
        { id: 'w-match', text: 'Finish 2 multiplayer matches', have: await count('SELECT COUNT(*) AS n FROM match_players p JOIN matches m ON m.id = p.match_id WHERE p.user_id = ? AND m.finished_at > ?', userId, new Date(now().getTime() - 7 * 86_400_000).toISOString()), goal: 2 },
      ].map(clip),
    }
  }

  return {
    units, hidden, lesson,
    async learning(userId: number): Promise<Learning> { return { units: await units(userId), games: await games(userId), hidden: await hidden(), topics: (await db.all<{ topic: string }>('SELECT topic FROM topic_progress WHERE user_id = ? AND right_at IS NOT NULL', userId)).map((t) => t.topic) } },

    async unit(userId: number, id: string): Promise<UnitDetail> {
      if (!unitOpen(id)) throw new HttpError(404, 'That unit is not in the syllabus.')
      const extra = (await db.get<{ n: number; pyq: number }>('SELECT COUNT(*) AS n, COUNT(source) AS pyq FROM custom_questions WHERE unit = ? AND live = 1', id))!
      return { id, ...(await lesson(id)), questions: available(id) + extra.n, pyqs: extra.pyq, chapter: CHAPTERS.find((c) => CHAPTER_UNIT[c.source.id] === id)?.source.id ?? null, progress: (await units(userId)).find((u) => u.id === id)! }
    },

    async topic(userId: number, id: string): Promise<TopicDetail> {
      const l = topicOpen(id) && TOPIC_LESSONS.has(id) ? await topicText(id) : null, row = await db.get<{ tries: number; right_at: string | null }>('SELECT tries, right_at FROM topic_progress WHERE user_id = ? AND topic = ?', userId, id)
      if (!l) throw new HttpError(404, 'That topic is not in the syllabus.')
      await db.run('INSERT INTO topic_visits (user_id, topic, at) VALUES (?, ?, ?) ON CONFLICT (user_id, topic) DO UPDATE SET at = excluded.at', userId, id, now().toISOString())
      const done = Boolean(row?.right_at)
      return { id, goals: l.goals, text: l.text, question: l.question, options: l.options, tries: row?.tries ?? 0, done, answer: done ? l.answer : null, why: done ? l.why : null }
    },
    /** The check question of a topic. Right the first time is worth most, and it is paid once. */
    checkTopic(userId: number, id: string, choice: number, zone: string): Promise<TopicCheck> {
      return db.transaction(async () => {
        await db.lock(userId)
        const l = topicOpen(id) && TOPIC_LESSONS.has(id) ? await topicText(id) : null
        if (!l) throw new HttpError(404, 'That topic is not in the syllabus.')
        const row = await db.get<{ tries: number; right_at: string | null }>('SELECT tries, right_at FROM topic_progress WHERE user_id = ? AND topic = ?', userId, id), tries = (row?.tries ?? 0) + 1, right = choice === l.answer
        if (row?.right_at) return { right, xp: 0, newBadges: [], why: l.why }
        const day = today(zone)
        await db.run('INSERT INTO topic_progress (user_id, topic, tries, right_at) VALUES (?, ?, ?, ?) ON CONFLICT (user_id, topic) DO UPDATE SET tries = excluded.tries, right_at = excluded.right_at', userId, id, tries, right ? now().toISOString() : null)
        if (tries === 1 || right) await rewards.evidence(userId, id.split('.')[0], 'topic', id, right ? 1 : 0, 1, day)
        const xp = right ? await rewards.pay(userId, `topic:${id}`, 'topic', tries === 1 ? 10 : tries === 2 ? 6 : 3, day) : 0
        return { right, xp, newBadges: right ? await quizzes.awardBadges(userId, await quizzes.streakOf(userId, day)) : [], why: right ? l.why : null }
      })
    },
    topicText,

    async start(userId: number, gameId: string, levelId: string): Promise<PlayState> {
      if (!gameById.get(gameId)?.levels.some((l) => l.id === levelId) || (await hidden()).includes(gameId) || levelOff(gameId, levelId)) throw new HttpError(404, 'That level does not exist.')
      const id = await db.insert('INSERT INTO plays (user_id, game, level, started_at) VALUES (?, ?, ?, ?)', userId, gameId, levelId, now().toISOString())
      return { id, tries: 0, hints: 0, score: 0, solved: false }
    },
    async hint(userId: number, playId: number): Promise<PlayState> {
      const p = await findPlay(userId, playId)
      if (!p.hints && !p.solved) await db.run('UPDATE plays SET hints = 1 WHERE id = ?', playId)
      return state(await findPlay(userId, playId))
    },
    /** The browser sends only what the player set. The result is worked out here. */
    move(userId: number, playId: number, move: number[], zone: string): Promise<MoveResult> {
      return db.transaction(async () => {
        await db.lock(userId)
        const p = await findPlay(userId, playId), g = gameById.get(p.game)!, level = g.levels.find((l) => l.id === p.level) as Level<unknown>
        if (p.solved) throw new HttpError(409, 'You have solved this level. Start it again to improve your score.')
        if (!legalMove(g, level, move)) throw new HttpError(400, 'That move is not possible in this level.')
        const verdict = g.judge(level.data, move), tries = p.tries + 1, score = Math.max(p.score, finalScore(verdict.score, g.action ? 1 : tries, p.hints)), day = today(zone), unit = g.topic.split('.')[0]
        await db.run('UPDATE plays SET tries = ?, score = ?, solved = ?, played_at = ? WHERE id = ?', tries, score, Number(verdict.solved), now().toISOString(), playId)
        let xp = 0, newBadges: MoveResult['newBadges'] = []
        if (verdict.solved) {
          xp = await rewards.pay(userId, `level:${p.level}`, 'game', levelXp(score, level.difficulty), day)
          await rewards.evidence(userId, unit, 'game', p.level, score / 100, 2, day)
          newBadges = await quizzes.awardBadges(userId, await quizzes.streakOf(userId, day))
        } else if (tries === 3) await rewards.evidence(userId, unit, 'game-miss', p.level, 0, 1, day)
        return { verdict: verdict.solved || g.action || tries >= REVEAL_AFTER ? verdict : { ...verdict, lines: [] }, play: { id: playId, tries, hints: p.hints, score, solved: verdict.solved }, xp, newBadges }
      })
    },

    async dashboard(user: UserRow, zone: string, recentPapers: Dashboard['recentPapers'], revision: { due: number; saved: number }): Promise<Dashboard> {
      const day = today(zone), days: string[] = [day]
      while (days.length < 7) days.unshift(previousDay(days[0]))
      const xp = await db.all<{ day: string; xp: number }>('SELECT day, SUM(xp) AS xp FROM (SELECT day, xp FROM attempts WHERE user_id = ? AND day >= ? UNION ALL SELECT day, xp FROM xp_events WHERE user_id = ? AND day >= ?) AS earned GROUP BY day', user.id, days[0], user.id, days[0])
      const xpWeek = days.map((d) => ({ day: d, xp: xp.find((x) => x.day === d)?.xp ?? 0 }))
      const all = await units(user.id), mine = unitsFor(user.exam), known = new Map(all.map((u) => [u.id, u])), done = await games(user.id), off = new Set(await hidden())
      const subjects = EXAMS[user.exam].subjects.map((id) => { const list = mine.filter((u) => u.subject === id).map((u) => known.get(u.id)!); return { id, mastery: Math.round(list.reduce((s, u) => s + (u.mastery ?? 0), 0) / list.length), touched: list.filter((u) => u.answers).length, units: list.length } })
      const weak = mine.map((u) => known.get(u.id)!).filter((u) => u.answers >= 4 && u.mastery! < 70).sort((a, b) => a.mastery! - b.mastery!).slice(0, 4).map((u) => ({ unit: u.id, mastery: u.mastery! }))

      const recentTopics = await db.all<{ topic: string; at: string; done: string | null }>('SELECT v.topic, v.at, p.right_at AS done FROM topic_visits v LEFT JOIN topic_progress p ON p.user_id = v.user_id AND p.topic = v.topic WHERE v.user_id = ? ORDER BY v.at DESC LIMIT 5', user.id)
      // Next steps: mend what is weak, then finish what is started, then open something new with a game in it.
      const next: Dashboard['next'] = [], add = (n: Dashboard['next'][number]) => { if (next.length < 4 && !next.some((x) => x.to === n.to)) next.push(n) }
      const solved = (game: string) => Object.values(done.find((g) => g.game === game)?.levels ?? {}).filter((l) => l.solved).length
      const last = recentTopics.map((t) => ({ ...t, at: topicById.get(t.topic) })).find((t) => t.at?.unit.exams.includes(user.exam))
      if (last?.at) {
        const { unit, topic } = last.at, after = last.done ? unit.topics[unit.topics.indexOf(topic) + 1] : undefined
        if (!last.done) add({ unit: unit.id, kind: 'read', to: `/topic/${topic.id}`, title: topic.name, reason: 'Continue where you stopped' })
        else if (after) add({ unit: unit.id, kind: 'read', to: `/topic/${after.id}`, title: after.name, reason: `Next after ${topic.name}` })
      }
      for (const w of weak.slice(0, 2)) add({ unit: w.unit, kind: 'practice', to: `/learn/${w.unit}`, title: unitById.get(w.unit)!.name, reason: `Mastery is ${w.mastery}%. Read the key ideas, then practise.` })
      const live = Object.entries(LIVE).filter(([topic, g]) => g.topicGame && !off.has(g.id) && topicOpen(topic) && topicById.get(topic)!.unit.exams.includes(user.exam)).map(([topic, g]) => ({ unit: topicById.get(topic)!.unit, g }))
      for (const { unit, g } of live) { const n = solved(g.id); if (n && n < infoById.get(g.id)!.levels.length) add({ unit: unit.id, kind: 'game', to: g.to, title: g.name, reason: `${n} of ${infoById.get(g.id)!.levels.length} levels solved` }) }
      const fresh = live.filter(({ g }) => !solved(g.id))
      for (const { unit, g } of rng(`${user.id}|${day}`).shuffle(fresh)) add({ unit: unit.id, kind: 'game', to: g.to, title: g.name, reason: `New: ${unit.name.toLowerCase()} as a game` })
      const before: string[] = [previousDay(days[0])]
      while (before.length < 7) before.unshift(previousDay(before[0]))
      const record = await db.all<{ day: string; source: string; n: number; good: number }>('SELECT day, source, COUNT(*) AS n, SUM(CASE WHEN score = 1 THEN 1 ELSE 0 END) AS good FROM evidence WHERE user_id = ? AND day >= ? GROUP BY day, source', user.id, before[0])
      const span = (from: string, to: string) => { const rows = record.filter((r) => r.day >= from && r.day <= to), asked = rows.filter((r) => !['game', 'game-miss', 'cup'].includes(r.source)); return { answers: asked.reduce((s, r) => s + r.n, 0), right: asked.reduce((s, r) => s + r.good, 0), levels: rows.filter((r) => r.source === 'game').reduce((s, r) => s + r.n, 0) } }
      const sources = new Set((await db.all<{ source: string }>('SELECT DISTINCT source FROM evidence WHERE user_id = ?', user.id)).map((s) => s.source))
      const tried = { topic: sources.has('topic'), game: sources.has('game') || done.length > 0, practice: sources.has('practice'), test: sources.has('test') || recentPapers.some((p) => p.timed && p.submittedAt) }
      const recentGames = await db.all<{ game: string; level: string; score: number; at: string }>('SELECT game, level, score, played_at AS at FROM plays WHERE user_id = ? AND tries > 0 ORDER BY played_at DESC LIMIT 5', user.id)
      return { today: xpWeek[6].xp, goal: user.daily_goal, xpWeek, coins: await rewards.coins(user.id, await quizzes.totalXp(user.id)), subjects, next, weak, recentGames, recentPapers, revisionDue: revision.due, saved: revision.saved, recentTopics: recentTopics.map((t) => ({ topic: t.topic, at: t.at, done: t.done !== null })), week: span(days[0], day), lastWeek: span(before[0], before[6]), tried, ...(await missions(user.id, day)) }
    },

    async cup(userId: number): Promise<Cup> {
      const cup = cupOf(now()), mine = await db.all<{ round: number; score: number; tries: number }>('SELECT round, score, tries FROM cup_entries WHERE user_id = ? AND cup = ?', userId, cup.id)
      const table = await db.all<{ userId: number; name: string; avatar: string; score: number }>('SELECT u.id AS "userId", u.name, u.avatar, SUM(c.score) AS score FROM cup_entries c JOIN users u ON u.id = c.user_id WHERE c.cup = ? AND u.on_leaderboard = 1 GROUP BY u.id, u.name, u.avatar ORDER BY SUM(c.score) DESC, MAX(c.at) LIMIT 50', cup.id)
      return {
        id: cup.id, game: cup.game.id, name: cup.game.name, endsAt: cup.endsAt,
        rounds: Array.from({ length: CUP_ROUNDS }, (_, round) => { const r = mine.find((m) => m.round === round); return { round, score: r?.score ?? 0, tries: r?.tries ?? 0 } }),
        table: table.map((t, i) => ({ rank: i + 1, name: t.name, avatar: t.avatar, score: t.score, isYou: t.userId === userId })),
      }
    },
    cupMove(userId: number, round: number, move: number[], zone: string) {
      return db.transaction(async () => {
        await db.lock(userId)
        const cup = cupOf(now())
        if (round >= CUP_ROUNDS) throw new HttpError(404, 'The cup has five rounds.')
        const level = cupLevel(cup, round), row = await db.get<{ tries: number; score: number }>('SELECT tries, score FROM cup_entries WHERE user_id = ? AND cup = ? AND round = ?', userId, cup.id, round)
        if ((row?.tries ?? 0) >= CUP_TRIES) throw new HttpError(409, 'You have used all three tries in this round.')
        if (!legalMove(cup.game, level, move)) throw new HttpError(400, 'That move is not possible in this round.')
        const verdict = cup.game.judge(level.data, move), tries = (row?.tries ?? 0) + 1, score = Math.max(row?.score ?? 0, finalScore(verdict.score, tries, 0)), day = today(zone)
        // A solved round is closed, so the worked solution cannot be used to improve it.
        const used = verdict.solved ? CUP_TRIES : tries
        await db.run('INSERT INTO cup_entries (user_id, cup, round, tries, score, at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (user_id, cup, round) DO UPDATE SET tries = excluded.tries, score = excluded.score, at = excluded.at', userId, cup.id, round, used, score, now().toISOString())
        const xp = await rewards.pay(userId, `cup:${cup.id}:${round}`, 'cup', Math.round(score * 0.4), day)
        await rewards.evidence(userId, cup.game.topic.split('.')[0], 'cup', `${cup.id}:${round}`, verdict.score / 100, 1, day)
        await quizzes.awardBadges(userId, await quizzes.streakOf(userId, day))
        // While tries are left, only the direction of the mistake is shown.
        return { verdict: used >= CUP_TRIES ? verdict : { ...verdict, lines: [] }, tries: used, score, xp }
      })
    },
  }
}
export type Learn = ReturnType<typeof createLearning>
