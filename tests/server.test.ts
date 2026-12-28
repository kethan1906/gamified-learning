import request from 'supertest'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { DAILY_BONUS, levelFor, levelProgress, LEVELS, XP } from '../shared/progression'
import type { Attempt, Me, QuizResult } from '../shared/types'
import { createApp } from '../server/app'
import { CHAPTERS, dailyQuiz, getQuestion, getQuiz, papers, QUESTIONS } from '../server/content'
import { localDay, streakFrom } from '../server/days'
import { Db } from '../server/db'
import { freshDatabase } from './database'

describe('question bank', () => {
  test('every question has four different options, one correct, and an explanation', () => {
    expect(QUESTIONS).toHaveLength(96)
    expect(new Set(QUESTIONS.map((q) => q.id)).size).toBe(QUESTIONS.length)
    QUESTIONS.forEach((q) => {
      expect(new Set(q.options).size, q.prompt).toBe(4)
      expect(q.options[q.correctIndex]).toBeTruthy()
      expect(q.explanation.length).toBeGreaterThan(10)
    })
  })

  test('every chapter climbs from easy to hard, with notes', () => {
    CHAPTERS.forEach((c) => {
      expect(c.questions.map((q) => q.difficulty)).toEqual(['easy', 'easy', 'medium', 'medium', 'hard', 'hard'])
      expect(c.source.notes.length).toBeGreaterThanOrEqual(4)
    })
  })

  test('correct answers are spread over all four positions', () => {
    [0, 1, 2, 3].forEach((i) => expect(QUESTIONS.filter((q) => q.correctIndex === i).length).toBeGreaterThanOrEqual(10))
  })

  test('NEET papers have four questions per subject and share none', () => {
    papers.forEach((p) => ['physics', 'chemistry', 'biology'].forEach((s) => expect(p.questions.filter((q) => q.subjectId === s)).toHaveLength(4)))
    const ids = papers.flatMap((p) => p.questions.map((q) => q.id))
    expect(new Set(ids).size).toBe(ids.length)
  })

  test('the daily quiz is stable within a day and changes between days', () => {
    const ids = (day: string) => dailyQuiz(day).questions.map((q) => q.id).join()
    expect(ids('2027-01-01')).toBe(ids('2027-01-01'))
    expect(ids('2027-01-01')).not.toBe(ids('2027-01-02'))
  })
})

describe('progression', () => {
  test('levels change exactly at their thresholds', () => {
    expect(levelFor(0).level).toBe(1)
    expect(levelFor(LEVELS[1].xp - 1).level).toBe(1)
    expect(levelFor(LEVELS[1].xp).level).toBe(2)
    expect(levelProgress(75)).toMatchObject({ needed: 75, percent: 50 })
    expect(levelProgress(99_999)).toMatchObject({ next: null, percent: 100 })
  })

  test('the chapter quizzes alone are enough for level 5', () => {
    expect(QUESTIONS.reduce((sum, q) => sum + XP[q.difficulty], 0)).toBeGreaterThan(LEVELS[4].xp)
  })

  test('streaks survive until the end of the next day and break after a gap', () => {
    expect(streakFrom(['2027-01-01', '2027-01-02', '2027-01-03'], '2027-01-03')).toBe(3)
    expect(streakFrom(['2027-01-01', '2027-01-02'], '2027-01-03')).toBe(2)
    expect(streakFrom(['2027-01-01', '2027-01-02'], '2027-01-04')).toBe(0)
    expect(streakFrom(['2026-12-31', '2027-01-01'], '2027-01-01')).toBe(2)
  })

  test('the day follows the time zone of the user', () => {
    const at = new Date('2027-01-01T20:00:00Z')
    expect(localDay(at, 'Asia/Kolkata')).toBe('2027-01-02')
    expect(localDay(at, 'America/New_York')).toBe('2027-01-01')
  })
})

describe('API', () => {
  let db: Db
  let clock: Date
  let app: ReturnType<typeof createApp>

  beforeEach(async () => {
    db = await Db.open(await freshDatabase())
    clock = new Date()
    app = createApp(db, { rateLimits: false, now: () => clock })
  })
  afterEach(() => db.close())

  const signUp = async (name = 'Asha') => {
    const agent = request.agent(app)
    const res = await agent.post('/api/auth/register').send({ name, email: `${name}@Example.com`, password: 'password1' })
    expect(res.status).toBe(201)
    return agent
  }
  type Agent = Awaited<ReturnType<typeof signUp>>

  /** Take a whole quiz, answering the first `wrong` questions incorrectly. */
  const play = async (agent: Agent, quizId: string, wrong = 0): Promise<QuizResult> => {
    const attempt: Attempt = (await agent.post(`/api/quizzes/${quizId}/attempts`)).body
    let result: QuizResult | null = null
    for (const [i, { id }] of attempt.questions.entries()) {
      const { correctIndex } = getQuestion(id)!
      const res = await agent.post(`/api/attempts/${attempt.id}/answers`).send({ questionId: id, choice: i < wrong ? (correctIndex + 1) % 4 : correctIndex })
      result = res.body.result
    }
    return result!
  }
  const me = async (agent: Agent): Promise<Me> => (await agent.get('/api/session')).body

  test('accounts: register, sign out, sign in with any letter case', async () => {
    const agent = await signUp()
    expect((await me(agent)).user).toMatchObject({ name: 'Asha', email: 'asha@example.com' })
    expect(JSON.stringify(await me(agent))).not.toContain('password')
    await agent.post('/api/auth/logout')
    expect(await me(agent)).toBeNull()
    expect((await agent.post('/api/auth/login').send({ email: 'ASHA@example.com', password: 'password1' })).status).toBe(200)
    expect((await me(agent)).user.name).toBe('Asha')
  })

  test('accounts: bad input, duplicates and wrong passwords are refused', async () => {
    await signUp()
    const post = (path: string, body: object) => request(app).post(`/api/auth/${path}`).send(body)
    expect((await post('register', { name: 'Asha', email: 'asha@example.com', password: 'password1' })).status).toBe(409)
    expect((await post('register', { name: 'B', email: 'x', password: 'short' })).status).toBe(400)
    expect((await post('login', { email: 'asha@example.com', password: 'nope' })).status).toBe(401)
    expect((await post('login', { email: 'nobody@example.com', password: 'nope' })).status).toBe(401)
    expect((await request(app).get('/api/subjects')).status).toBe(401)
    expect((await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{bad')).status).toBe(400)
  })

  test('the session cookie is hidden from scripts and only its hash is stored', async () => {
    const res = await request(app).post('/api/auth/register').send({ name: 'Asha', email: 'a@example.com', password: 'password1' })
    const cookie = res.get('Set-Cookie')![0]
    expect(cookie).toMatch(/HttpOnly/)
    expect(cookie).toMatch(/SameSite=Strict/)
    const token = cookie.match(/jeeverse_session=(\w+)/)![1]
    expect((await db.get<{ token_hash: string }>('SELECT token_hash FROM sessions'))!.token_hash).not.toBe(token)
  })

  test('changing the password needs the current one and signs out other devices', async () => {
    const phone = await signUp()
    const laptop = request.agent(app)
    await laptop.post('/api/auth/login').send({ email: 'asha@example.com', password: 'password1' })
    expect((await laptop.put('/api/me/password').send({ current: 'wrong', next: 'password2' })).status).toBe(400)
    expect((await laptop.put('/api/me/password').send({ current: 'password1', next: 'password2' })).status).toBe(204)
    expect((await laptop.get('/api/subjects')).status).toBe(200)
    expect((await phone.get('/api/subjects')).status).toBe(401)
  })

  test('questions are sent without their answers', async () => {
    const agent = await signUp()
    const { body } = await agent.post('/api/quizzes/motion/attempts')
    expect(body.questions).toHaveLength(6)
    expect(JSON.stringify(body)).not.toMatch(/correctIndex|explanation/)
  })

  test('answering gives instant feedback and cannot be repeated or forged', async () => {
    const agent = await signUp()
    const { body: attempt } = await agent.post('/api/quizzes/motion/attempts')
    const { id, correctIndex } = getQuiz('motion')!.questions[0]
    const answer = (body: object) => agent.post(`/api/attempts/${attempt.id}/answers`).send(body)
    expect((await answer({ questionId: id, choice: 9 })).status).toBe(400)
    expect((await answer({ questionId: 'genetics-1', choice: 0 })).status).toBe(400)
    expect((await answer({ questionId: id, choice: correctIndex })).body).toMatchObject({ answer: { correct: true, xp: 10, correctIndex }, result: null })
    expect((await answer({ questionId: id, choice: correctIndex })).status).toBe(409)
    const ben = await signUp('Ben')
    expect((await ben.post(`/api/attempts/${attempt.id}/answers`).send({ questionId: id, choice: 0 })).status).toBe(404)
  })

  test('an unfinished quiz is resumed with its answers', async () => {
    const agent = await signUp()
    const first: Attempt = (await agent.post('/api/quizzes/motion/attempts')).body
    await agent.post(`/api/attempts/${first.id}/answers`).send({ questionId: 'motion-1', choice: 0 })
    const again: Attempt = (await agent.post('/api/quizzes/motion/attempts')).body
    expect(again.id).toBe(first.id)
    expect(Object.keys(again.answers)).toEqual(['motion-1'])
  })

  test('a perfect quiz pays XP once; replaying it pays nothing', async () => {
    const agent = await signUp()
    expect(await play(agent, 'motion')).toMatchObject({ score: 6, xp: 120, streak: 1, newBadges: ['first-steps', 'master-mind'], levelUp: null })
    expect(await play(agent, 'motion')).toMatchObject({ score: 6, xp: 0, newBadges: [] })
    expect((await me(agent)).stats).toMatchObject({ xp: 120, quizzes: 2, averageScore: 100 })
  })

  test('missed questions still pay when they are answered correctly later', async () => {
    const agent = await signUp()
    expect((await play(agent, 'motion', 2)).xp).toBe(100)
    expect((await play(agent, 'motion')).xp).toBe(20)
  })

  test('crossing a threshold reports the new level and leaves notifications', async () => {
    const agent = await signUp()
    await play(agent, 'motion')
    expect((await play(agent, 'genetics')).levelUp).toBe('Curious Learner')
    const titles = (await agent.get('/api/notifications')).body.map((n: { title: string }) => n.title)
    expect(titles).toEqual(['Level up: Curious Learner', 'Badge earned: Master Mind', 'Badge earned: First Steps'])
    await agent.post('/api/notifications/read')
    expect((await agent.get('/api/notifications')).body.every((n: { read: boolean }) => n.read)).toBe(true)
  })

  test('badges for all subjects and for an exam paper', async () => {
    const agent = await signUp()
    for (const id of ['motion', 'genetics', 'atomic-structure']) await play(agent, id, 1)
    expect((await play(agent, 'calculus', 1)).newBadges).toEqual(['all-rounder'])
    expect((await play(agent, 'neet-1', 4)).newBadges).toEqual(['quick-learner'])
    expect((await play(agent, 'neet-1', 3)).newBadges).toEqual(['exam-ready'])
  })

  test('the daily mission gives a bonus, runs once a day and builds a streak', async () => {
    const agent = await signUp()
    const start = clock.getTime()
    expect((await play(agent, 'daily')).bonus).toBe(DAILY_BONUS)
    expect((await agent.post('/api/quizzes/daily/attempts')).status).toBe(409)
    expect((await me(agent)).stats.dailyDone).toBe(true)
    clock = new Date(start + 86_400_000)
    expect((await me(agent)).stats).toMatchObject({ dailyDone: false, streak: 1 })
    await play(agent, 'daily')
    clock = new Date(start + 2 * 86_400_000)
    expect(await play(agent, 'daily')).toMatchObject({ streak: 3, newBadges: expect.arrayContaining(['on-fire']) })
    clock = new Date(start + 5 * 86_400_000)
    expect((await me(agent)).stats.streak).toBe(0)
  })

  test("another day's mission cannot be played", async () => {
    const agent = await signUp()
    expect((await agent.post('/api/quizzes/daily-2020-01-01/attempts')).status).toBe(404)
    expect((await agent.post('/api/quizzes/nope/attempts')).status).toBe(404)
  })

  test('the leaderboard ranks by XP, separates the week, and respects opting out', async () => {
    const [asha, ben, cy] = [await signUp(), await signUp('Ben'), await signUp('Cyrus')]
    clock = new Date(Date.now() - 20 * 86_400_000)
    await play(asha, 'motion')
    await play(asha, 'genetics')
    clock = new Date()
    await play(ben, 'motion')
    await play(cy, 'motion')
    const board = async (period: string) => (await ben.get(`/api/leaderboard?period=${period}`)).body
    expect((await board('all')).rows.map((r: { name: string; rank: number }) => [r.name, r.rank])).toEqual([['Asha', 1], ['Ben', 2], ['Cyrus', 2]])
    expect((await board('week')).rows.map((r: { name: string }) => r.name)).toEqual(['Ben', 'Cyrus'])
    await cy.patch('/api/me').send({ onLeaderboard: false })
    const all = await board('all')
    expect(all.rows).toHaveLength(2)
    expect(all.you).toMatchObject({ name: 'Ben', rank: 2, isYou: true })
    expect((await ben.get('/api/leaderboard?period=century')).status).toBe(400)
  })

  test('subjects show the best score; chapters carry notes', async () => {
    const agent = await signUp()
    await play(agent, 'motion', 2)
    const subjects = (await agent.get('/api/subjects')).body
    expect(subjects.map((s: { id: string }) => s.id)).toEqual(['physics', 'chemistry', 'biology', 'mathematics', 'neet'])
    expect(subjects[0].chapters[0]).toMatchObject({ id: 'motion', bestScore: 4, questions: 6 })
    expect((await agent.get('/api/chapters/motion')).body).toMatchObject({ subjectName: 'Physics', bestScore: 4 })
    expect((await agent.get('/api/chapters/magic')).status).toBe(404)
  })

  test('progress reports accuracy by subject, and reset clears it', async () => {
    const agent = await signUp()
    await play(agent, 'motion', 2)
    const { accuracy, history } = (await agent.get('/api/me/progress')).body
    expect(accuracy[0]).toEqual({ subject: 'Physics', answered: 6, correct: 4 })
    expect(history[0]).toMatchObject({ title: 'Motion in a straight line', score: 4, total: 6 })
    await agent.delete('/api/me/progress')
    expect((await me(agent)).stats).toMatchObject({ xp: 0, quizzes: 0, averageScore: null, streak: 0, badges: [] })
  })

  test('games keep records and refuse impossible results', async () => {
    const agent = await signUp()
    const save = (game: string, value: number) => agent.post('/api/games').send({ game, value })
    await save('reaction', 310)
    await save('reaction', 250)
    await save('tic-tac-toe', 0)
    await save('tic-tac-toe', 1)
    expect((await save('reaction', 1)).status).toBe(400)
    expect((await save('chess', 1)).status).toBe(400)
    expect((await agent.get('/api/games')).body).toEqual({
      ticTacToe: { wins: 1, draws: 1, losses: 0 }, reaction: { best: 250, plays: 2 }, sudoku: { best: null, plays: 0 },
    })
  })

  test('missions sync: repeats are ignored, bad data is refused, saves stay private and reset clears them', async () => {
    const [asha, ben] = [await signUp(), await signUp('Ben')]
    const run = { id: 'run-000001', mission: 'vr1', score: 88, time: 30.1, day: '2027-01-05', at: '2027-01-05T10:00:00.000Z' }
    const send = (agent: Agent, body: object) => agent.post('/api/missions').send({ runs: [], solved: [], ...body })
    await send(asha, { runs: [run], solved: [{ question: 'vr1-q1', day: '2027-01-05' }] })
    const again = await send(asha, { runs: [{ ...run, score: 100 }] })
    expect(again.body).toEqual({ runs: [run], solved: [{ question: 'vr1-q1', day: '2027-01-05' }] })
    expect((await send(ben, { runs: [run] })).body.runs).toHaveLength(1)
    expect((await send(asha, { runs: [{ ...run, id: 'run-000002', score: 101 }] })).status).toBe(400)
    expect((await send(asha, { runs: [{ ...run, id: 'run-000002', mission: 'moon' }] })).status).toBe(400)
    expect((await request(app).get('/api/missions')).status).toBe(401)
    await asha.delete('/api/me/progress')
    expect((await asha.get('/api/missions')).body).toEqual({ runs: [], solved: [] })
    expect((await ben.get('/api/missions')).body.runs).toHaveLength(1)
  })
})
