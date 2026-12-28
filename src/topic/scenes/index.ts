/** Each scene is downloaded only when its game is opened. */
import type { SceneMaker } from '../diorama'

const SCENES: Record<string, () => Promise<unknown>> = {
  arc: () => import('./arc').then((m) => m.arcScene), orbit: () => import('./orbit').then((m) => m.orbitScene), field: () => import('./field').then((m) => m.fieldScene), circuit: () => import('./circuit').then((m) => m.circuitScene), lens: () => import('./lens').then((m) => m.lensScene),
  molecule: () => import('./molecule').then((m) => m.moleculeScene), leap: () => import('./leap').then((m) => m.leapScene), slope: () => import('./slope').then((m) => m.slopeScene), drone: () => import('./drone').then((m) => m.droneScene),
  cell: () => import('./cell').then((m) => m.cellScene), heart: () => import('./heart').then((m) => m.heartScene), gene: () => import('./gene').then((m) => m.geneScene),
}
export const sceneFor = (game: string) => SCENES[game]() as Promise<SceneMaker<unknown>>
