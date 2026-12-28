/** Demo accounts with real quiz attempts, made by playing quizzes through the same service the API uses. */
import { friendCode, hashPassword } from './auth'
import { config } from './config'
import { getQuiz } from './content'
import { Db } from './db'
import { createQuizService } from './quizService'

const DAY = 86_400_000
const DEMO = { name: 'Asha Demo', email: 'demo@jeeverse.dev', password: 'demo12345' }

/** email, name, and per day (days ago): quizzes taken and how many of each quiz's questions to get wrong */
const PLAYERS: [string, string, [number, [string, number][]][]][] = [
  [DEMO.email, DEMO.name, [
    [2, [['motion', 1], ['cell-biology', 0]]], [1, [['atomic-structure', 2], ['quadratics', 1]]], [0, [['neet-1', 3]]],
  ]],
  ['ravi@jeeverse.dev', 'Ravi (demo)', [[3, [['calculus', 0], ['probability', 1], ['trigonometry', 0]]], [1, [['ray-optics', 1], ['motion', 0]]]]],
  ['meera@jeeverse.dev', 'Meera (demo)', [[9, [['genetics', 0], ['human-physiology', 0], ['plant-physiology', 1]]], [2, [['cell-biology', 2]]]]],
  ['john@jeeverse.dev', 'John (demo)', [[1, [['chemical-bonding', 3]]]]],
]

const db = await Db.open(config.databaseUrl)
const passwordHash = await hashPassword(DEMO.password)

for (const [email, name, days] of PLAYERS) {
  await db.run('DELETE FROM users WHERE email = ?', email)
  const userId = await db.insert('INSERT INTO users (name, email, password_hash, friend_code, created_at) VALUES (?, ?, ?, ?, ?)', name, email, passwordHash, friendCode(), new Date(Date.now() - 10 * DAY).toISOString())
  for (const [daysAgo, quizzes] of days) {
    const service = createQuizService(db, () => new Date(Date.now() - daysAgo * DAY))
    for (const [quizId, wrong] of quizzes) {
      const { id } = await service.start(userId, quizId, 'UTC')
      const all = getQuiz(quizId)!.questions
      for (const [i, q] of all.entries()) {
        // The mistakes go on the last, hardest questions.
        const choice = i >= all.length - wrong ? (q.correctIndex + 1) % q.options.length : q.correctIndex
        await service.answer(userId, id, q.id, choice, 'UTC')
      }
    }
  }
}
await db.close()
console.log(`Demo data ready. Sign in with ${DEMO.email} / ${DEMO.password}`)
