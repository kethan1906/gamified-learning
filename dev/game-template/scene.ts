/** The drawing. It shows what the numbers do and decides nothing: points come from rules.ts alone. */
import type { SceneMaker } from '../../src/topic/diorama'
import { HOT } from '../../src/topic/diorama'
import { box, rig, steel, wood } from '../../src/topic/scenes/rig'
import { acceleration, type Push } from './rules'

export const scene: SceneMaker<Push> = (d, data) => {
  // Build everything once. One unit is about as long as you like; keep the whole scene near the origin.
  box(d, 18, 0.3, 5, steel(), [0, -0.15, 0])
  const size = 0.9 + data.mass / 60, crate = box(d, size, size, size, wood(), [-7, size / 2, 0]), tag = d.label(`${data.mass} kg`, 0.5, [-7, size + 0.9, 0], { ink: HOT })
  const place = (x: number) => { crate.position.x = x; tag.sprite.position.x = x }
  return rig(d, {
    // Where the camera looks, from which side, and how much has to fit into the picture.
    view: { target: [0, 1.4, 0], yaw: 0.3, pitch: 0.22, dist: 20, span: 11 },
    // How long the result plays, in seconds.
    seconds: 2.6,
    // The controls moved: back to the start position.
    set: () => place(-7),
    // The result plays. `t` runs from 0 to 1. The wanted acceleration carries the crate to the right end.
    go: (t, _solved, _dt, [force]) => place(Math.min(8, -7 + 13 * Math.min(2, acceleration(data, force) / data.want) * t * t)),
  })
}
