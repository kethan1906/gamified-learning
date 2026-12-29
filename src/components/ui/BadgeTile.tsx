import type { BadgeId } from '../../../shared/progression'
import { BADGES } from '../../../shared/progression'
import { Element, symbolOf } from '.'

const COLORS = ['reward', 'physics', 'chemistry', 'mathematics', 'biology']
/** A badge looks like an element of the periodic table, and gets its colour when it is earned. */
export default function BadgeTile({ id, earned }: { id: BadgeId; earned: boolean }) {
  const i = BADGES.findIndex((b) => b.id === id)
  return <Element symbol={symbolOf(BADGES[i].name)} number={i + 1} className={earned ? COLORS[i % COLORS.length] : 'locked'} />
}
