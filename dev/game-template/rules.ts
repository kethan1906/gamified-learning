/**
 * The rules of the game: texts, levels, and how a move is judged. No drawing and no browser here, because the server
 * runs this file too. `lab` is the kit for "set a value and compare". The others are in shared/games/kit.ts.
 */
import { lab } from '../../shared/games/kit'
import { f } from '../../shared/games/types'

/** What makes one level different from another. The scene gets the same object. */
export interface Push { mass: number; want: number }
/** The science in one place, so that the rules and the scene can never disagree. */
export const acceleration = (d: Push, force: number) => force / d.mass

const brief = (d: Push) => `Push the ${d.mass} kg crate so that it speeds up at ${f(d.want)} m/s².`
export default lab<Push>({
  id: 'template', name: 'Template Game', topic: 'laws.friction', tagline: 'One line that makes a student curious.', run: 'Push',
  goals: ['Find a force from mass and acceleration', 'Tell what doubling the mass does'],
  ideas: [['Force and acceleration', 'The same force gives a heavy crate a smaller acceleration than a light one.'], ['Only the sum counts', 'If several forces act, add them first. Their sum gives the acceleration.']],
  how: ['Read the mass and the acceleration that is wanted.', 'Work out the force on paper.', 'Set it, push, and compare.'],
  formulas: [['F = ma', 'the sum of the forces is mass times acceleration']],
  // Shown as small notes beside the task.
  given: (d) => [`Mass ${d.mass} kg`, `Wanted ${f(d.want)} m/s²`],
  // Label, unit, smallest, largest, step, and where it starts. The start must not solve the level.
  dials: () => [['Force', 'N', 0, 200, 1, 10]],
  // The right setting. The tests put it in and expect full marks.
  answer: (d) => [d.mass * d.want],
  // What happens with the student's setting, and what should happen. Points fall with the distance between them.
  out: (d, [force]) => acceleration(d, force), want: (d) => d.want,
  say: ['The crate speeds up exactly as wanted', 'Too slow: more force is needed', 'Too fast: less force is needed'],
  // The worked solution, with the student's own numbers. At least two lines.
  lines: (d, [force]) => [`F = ma = ${d.mass} × ${f(d.want)} = ${f(d.mass * d.want)} N.`, `You pushed with ${f(force)} N, which gives a = ${f(force)}/${d.mass} = ${f(acceleration(d, force))} m/s².`],
  // At least five levels, from easy (1) to hard (3). A level is: title, difficulty, data, task, hint.
  levels: [
    ['First push', 1, { mass: 20, want: 2 }, brief({ mass: 20, want: 2 }), 'Multiply the mass by the acceleration.'],
    ['Heavier', 1, { mass: 50, want: 2 }, brief({ mass: 50, want: 2 }), 'The same acceleration, but more mass.'],
    ['Gentle start', 2, { mass: 60, want: 0.5 }, brief({ mass: 60, want: 0.5 }), 'Half a metre per second, every second.'],
    ['Quick start', 2, { mass: 24, want: 3.5 }, brief({ mass: 24, want: 3.5 }), 'F = 24 × 3.5.'],
    ['Exam style', 3, { mass: 48, want: 3.75 }, brief({ mass: 48, want: 3.75 }), 'Write 3.75 as 15/4.'],
  ],
  // A new level for matches and the weekly cup. Use only `r` for chance, never Math.random: both players must get the same.
  make: (r, difficulty) => { const d = { mass: r.int(5, 12) * 4, want: difficulty === 1 ? r.int(1, 4) : r.int(2, 16) / 4 }; return [d, brief(d), 'F = ma.'] },
})
