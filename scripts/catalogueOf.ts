import { ACTION_GAMES, TOPIC_GAMES } from '../shared/games'
import type { TopicGame } from '../shared/games/types'

const line = (g: TopicGame) => JSON.stringify({ id: g.id, name: g.name, topic: g.topic, tagline: g.tagline, levels: g.levels.map((l) => ({ id: l.id, title: l.title, difficulty: l.difficulty })) })
export const catalogueOf = () => `{"topic":[\n${TOPIC_GAMES.map(line).join(',\n')}\n],"action":[\n${ACTION_GAMES.map(line).join(',\n')}\n]}\n`
