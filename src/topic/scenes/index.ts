/** Each scene is downloaded only when its game is opened. */
import { MODULE_SCENES } from '../../../modules/scenes'
import type { SceneMaker } from '../diorama'

const SCENES: Record<string, () => Promise<unknown>> = {
  arc: () => import('./arc').then((m) => m.arcScene), orbit: () => import('./orbit').then((m) => m.orbitScene), field: () => import('./field').then((m) => m.fieldScene), circuit: () => import('./circuit').then((m) => m.circuitScene), lens: () => import('./lens').then((m) => m.lensScene),
  molecule: () => import('./molecule').then((m) => m.moleculeScene), leap: () => import('./leap').then((m) => m.leapScene), slope: () => import('./slope').then((m) => m.slopeScene), drone: () => import('./drone').then((m) => m.droneScene),
  cell: () => import('./cell').then((m) => m.cellScene), heart: () => import('./heart').then((m) => m.heartScene), gene: () => import('./gene').then((m) => m.geneScene),
  loop: () => import('./loop').then((m) => m.loopScene),
  bank: () => import('./bank').then((m) => m.bankScene),
  pendulum: () => import('./pendulum').then((m) => m.pendulumScene),
  beam: () => import('./beam').then((m) => m.beamScene),
  photo: () => import('./photo').then((m) => m.photoScene),
  vault: () => import('./vault').then((m) => m.vaultScene),
  battery: () => import('./battery').then((m) => m.batteryScene),
  dose: () => import('./dose').then((m) => m.doseScene),
  conic: () => import('./conic').then((m) => m.conicScene),
  area: () => import('./area').then((m) => m.areaScene),
  reader: () => import('./reader').then((m) => m.readerScene),
  kidney: () => import('./kidney').then((m) => m.kidneyScene),
  ...Object.fromEntries((['scales', 'shop', 'ring', 'dock', 'ramp', 'buffer', 'yard'] as const).map((id) => [id, () => import('./mechanics').then((m) => m[`${id}Scene`])])),
  ...Object.fromEntries((['crane', 'span', 'race', 'skate', 'weigh', 'kepler', 'wire', 'venturi', 'bead', 'bath', 'wall'] as const).map((id) => [id, () => import('./bodies').then((m) => m[`${id}Scene`])])),
  ...Object.fromEntries((['piston', 'squeeze', 'engine', 'swarm', 'blend', 'bounce', 'strings', 'beats'] as const).map((id) => [id, () => import('./heat').then((m) => m[`${id}Scene`])])),
  ...Object.fromEntries((['balance', 'flux', 'volts', 'capbank', 'puller', 'loads', 'jockey', 'coil', 'meter', 'magsort', 'induce', 'radio', 'grid', 'rescue'] as const).map((id) => [id, () => import('./electric').then((m) => m[`${id}Scene`])])),
  ...Object.fromEntries((['mirror', 'fibre', 'scope', 'slits', 'polar', 'ewave', 'foil', 'bind', 'rect', 'zener', 'gauge', 'tube'] as const).map((id) => [id, () => import('./light').then((m) => m[`${id}Scene`])])),
  ...Object.fromEntries((['isomers', 'shelter', 'twist', 'depot', 'traffic', 'flip', 'auction', 'route', 'dye', 'life'] as const).map((id) => [id, () => import('./organic').then((m) => m[`${id}Scene`])])),
  ...Object.fromEntries((['grams', 'react', 'formula', 'orbital', 'hotel', 'ladder', 'mos', 'boiling', 'hess', 'gibbs'] as const).map((id) => [id, () => import('./matterlab').then((m) => m[`${id}Scene`])])),
  ...Object.fromEntries((['vapour', 'icy', 'pushpull', 'steady', 'trade', 'ions', 'rates', 'hill', 'titre'] as const).map((id) => [id, () => import('./solutions').then((m) => m[`${id}Scene`])])),
  ...Object.fromEntries((['trends', 'pblock', 'dion', 'rare', 'seats', 'split', 'cleaner', 'ash', 'salts'] as const).map((id) => [id, () => import('./elements').then((m) => m[`${id}Scene`])])),
  ...Object.fromEntries((['venn', 'machine', 'spin', 'roots', 'warp', 'crossing', 'podium', 'pascal', 'stairs', 'match'] as const).map((id) => [id, () => import('./algebra').then((m) => m[`${id}Scene`])])),
  ...Object.fromEntries((['bridge', 'biggest', 'unwind', 'flow', 'laser', 'hoop', 'skybridge', 'evened', 'factory'] as const).map((id) => [id, () => import('./calculus').then((m) => m[`${id}Scene`])])),
}
export const sceneFor = (game: string) => (SCENES[game] ?? MODULE_SCENES[game])() as Promise<SceneMaker<unknown>>
