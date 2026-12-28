/** Friends, the avatar shop and match history. */
import { AVATAR_COLORS, AVATAR_HATS, readAvatar } from '../shared/progression'
import type { Friends, MatchSummary } from '../shared/types'
import { friendCode, type UserRow } from './auth'
import type { Db } from './db'
import { HttpError } from './http'
import type { QuizService } from './quizService'
import type { Rewards } from './rewards'

const MAX_FRIENDS = 200

export const createPeople = (db: Db, quizzes: QuizService, rewards: Rewards, now: () => Date, online: (userId: number) => boolean) => ({
  async friends(user: UserRow): Promise<Friends> {
    let code = user.friend_code
    if (!code) { code = friendCode(); await db.run('UPDATE users SET friend_code = ? WHERE id = ?', code, user.id) }
    const people = (sql: string) => db.all<{ id: number; name: string; avatar: string; rating: number; xpWeek: number }>(sql, user.id, user.id)
    const since = new Date(now().getTime() - 7 * 86_400_000).toISOString()
    const friends = await db.all<{ id: number; name: string; avatar: string; rating: number; xpWeek: number }>(`
      SELECT u.id, u.name, u.avatar, u.rating,
        (SELECT COALESCE(SUM(xp), 0) FROM attempts WHERE user_id = u.id AND completed_at > ?) + (SELECT COALESCE(SUM(xp), 0) FROM xp_events WHERE user_id = u.id AND at > ?) AS "xpWeek"
      FROM friendships f JOIN friendships back ON back.user_id = f.friend_id AND back.friend_id = f.user_id JOIN users u ON u.id = f.friend_id
      WHERE f.user_id = ? ORDER BY u.name`, since, since, user.id)
    const incoming = await people('SELECT u.id, u.name FROM friendships f JOIN users u ON u.id = f.user_id WHERE f.friend_id = ? AND NOT EXISTS (SELECT 1 FROM friendships b WHERE b.user_id = ? AND b.friend_id = f.user_id)')
    const outgoing = await people('SELECT u.id, u.name FROM friendships f JOIN users u ON u.id = f.friend_id WHERE f.user_id = ? AND NOT EXISTS (SELECT 1 FROM friendships b WHERE b.friend_id = ? AND b.user_id = f.friend_id)')
    return { code, friends: friends.map((f) => ({ ...f, online: online(f.id) })), incoming: incoming.map(({ id, name }) => ({ id, name })), outgoing: outgoing.map(({ id, name }) => ({ id, name })) }
  },
  /** By code, so that nobody can look other students up by name or email. */
  async addFriend(user: UserRow, code: string) {
    const other = await db.get<{ id: number; name: string }>('SELECT id, name FROM users WHERE friend_code = ?', code.trim().toUpperCase())
    if (!other) throw new HttpError(404, 'No student has that code. Check it and try again.')
    if (other.id === user.id) throw new HttpError(400, 'That is your own code.')
    if ((await db.get<{ n: number }>('SELECT COUNT(*) AS n FROM friendships WHERE user_id = ?', user.id))!.n >= MAX_FRIENDS) throw new HttpError(409, 'Your friends list is full.')
    const fresh = await db.run('INSERT INTO friendships (user_id, friend_id, created_at) VALUES (?, ?, ?) ON CONFLICT DO NOTHING', user.id, other.id, now().toISOString())
    const mutual = await db.get('SELECT 1 AS n FROM friendships WHERE user_id = ? AND friend_id = ?', other.id, user.id)
    if (fresh) await quizzes.notify(other.id, mutual ? 'New friend' : 'Friend request', mutual ? `You and ${user.name} are friends now.` : `${user.name} wants to be friends.`, '/multiplayer')
    return { name: other.name, friends: Boolean(mutual) }
  },
  async accept(user: UserRow, friendId: number) {
    if (!(await db.get('SELECT 1 AS n FROM friendships WHERE user_id = ? AND friend_id = ?', friendId, user.id))) throw new HttpError(404, 'That request is gone.')
    await db.run('INSERT INTO friendships (user_id, friend_id, created_at) VALUES (?, ?, ?) ON CONFLICT DO NOTHING', user.id, friendId, now().toISOString())
    await quizzes.notify(friendId, 'New friend', `You and ${user.name} are friends now.`, '/multiplayer')
  },
  async removeFriend(user: UserRow, friendId: number) {
    await db.run('DELETE FROM friendships WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)', user.id, friendId, friendId, user.id)
  },
  areFriends: async (a: number, b: number) => (await db.get<{ n: number }>('SELECT COUNT(*) AS n FROM friendships WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)', a, b, b, a))!.n === 2,

  async shop(user: UserRow) {
    const owned = (await db.all<{ item: string }>('SELECT item FROM coin_spends WHERE user_id = ?', user.id)).map((o) => o.item)
    return { coins: await rewards.coins(user.id, await quizzes.totalXp(user.id)), owned }
  },
  /** Wearing something that is not owned yet buys it. */
  wear(user: UserRow, avatar: string) {
    return db.transaction(async () => {
      await db.lock(user.id)
      const [c, h] = avatar.split(':'), color = AVATAR_COLORS.find((x) => x.id === c), hat = AVATAR_HATS.find((x) => x.id === h)
      if (!color || !hat) throw new HttpError(400, 'That is not in the shop.')
      for (const item of [{ key: `color:${color.id}`, coins: color.coins }, { key: `hat:${hat.id}`, coins: hat.coins }]) {
        if (!item.coins || await db.get('SELECT 1 AS n FROM coin_spends WHERE user_id = ? AND item = ?', user.id, item.key)) continue
        if (await rewards.coins(user.id, await quizzes.totalXp(user.id)) < item.coins) throw new HttpError(409, 'You do not have enough coins yet. Ten XP earns one coin.')
        await db.run('INSERT INTO coin_spends (user_id, item, coins) VALUES (?, ?, ?)', user.id, item.key, item.coins)
      }
      const { color: a, hat: b } = readAvatar(avatar)
      await db.run('UPDATE users SET avatar = ? WHERE id = ?', `${a.id}:${b.id}`, user.id)
    })
  },

  async history(userId: number): Promise<MatchSummary[]> {
    const mine = await db.all<{ id: number; mode: string; subject: string; ranked: number; at: string; score: number; place: number; ratingChange: number }>('SELECT m.id, m.mode, m.subject, m.ranked, m.finished_at AS at, p.score, p.place, p.rating_change AS "ratingChange" FROM match_players p JOIN matches m ON m.id = p.match_id WHERE p.user_id = ? ORDER BY m.id DESC LIMIT 15', userId)
    if (!mine.length) return []
    const all = await db.all<{ match: number; name: string; score: number; place: number }>(`SELECT p.match_id AS match, u.name, p.score, p.place FROM match_players p JOIN users u ON u.id = p.user_id WHERE p.match_id IN (${mine.map(() => '?').join()}) ORDER BY p.place`, ...mine.map((m) => m.id))
    return mine.map((m) => ({ ...m, ranked: m.ranked === 1, players: all.filter((p) => p.match === m.id).map(({ name, score, place }) => ({ name, score, place })) }))
  },
  /** Every topic game played, newest first. */
  async plays(userId: number, before: number) {
    return (await db.all<{ id: number; game: string; level: string; score: number; solved: number; tries: number; at: string }>('SELECT id, game, level, score, solved, tries, played_at AS at FROM plays WHERE user_id = ? AND tries > 0 AND id < ? ORDER BY id DESC LIMIT 30', userId, before)).map((p) => ({ ...p, solved: p.solved === 1 }))
  },
  /** For teachers: the matches they hosted, with every student's result. */
  async classes(userId: number) {
    const matches = await db.all<{ id: number; mode: string; subject: string; at: string }>('SELECT id, mode, subject, finished_at AS at FROM matches WHERE classroom_host = ? ORDER BY id DESC LIMIT 30', userId)
    if (!matches.length) return []
    const all = await db.all<{ match: number; name: string; score: number; place: number }>(`SELECT p.match_id AS match, u.name, p.score, p.place FROM match_players p JOIN users u ON u.id = p.user_id WHERE p.match_id IN (${matches.map(() => '?').join()}) ORDER BY p.place`, ...matches.map((m) => m.id))
    return matches.map((m) => ({ ...m, players: all.filter((p) => p.match === m.id).map(({ name, score, place }) => ({ name, score, place })) }))
  },
})
export type People = ReturnType<typeof createPeople>
