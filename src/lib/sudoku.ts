/** Sudoku generator and checks. Grids are 81 numbers, row by row, with 0 for an empty cell. */
export type Grid = number[]

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9]

/** Cells sharing a row, column or box with each cell. */
export const PEERS: number[][] = Array.from({ length: 81 }, (_, i) => {
  const [r, c] = [Math.floor(i / 9), i % 9]
  return Array.from({ length: 81 }, (_, j) => j).filter((j) => {
    const [r2, c2] = [Math.floor(j / 9), j % 9]
    return j !== i && (r === r2 || c === c2 || (Math.floor(r / 3) === Math.floor(r2 / 3) && Math.floor(c / 3) === Math.floor(c2 / 3)))
  })
})

const candidates = (grid: Grid, cell: number) => {
  const taken = new Set(PEERS[cell].map((p) => grid[p]))
  return DIGITS.filter((d) => !taken.has(d))
}

const shuffle = <T>(items: T[], random: () => number) => {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

/**
 * Backtracking search that always fills the most constrained cell. Counts solutions up to `limit`
 * and leaves the last one found in `found`.
 */
const search = (grid: Grid, limit: number, random?: () => number, found?: { grid?: Grid }): number => {
  let cell = -1
  let options: number[] = []
  for (let i = 0; i < 81; i += 1) {
    if (grid[i]) continue
    const c = candidates(grid, i)
    if (cell === -1 || c.length < options.length) [cell, options] = [i, c]
    if (options.length <= 1) break
  }
  if (cell === -1) {
    if (found) found.grid = [...grid]
    return 1
  }
  let solutions = 0
  for (const digit of random ? shuffle(options, random) : options) {
    grid[cell] = digit
    solutions += search(grid, limit - solutions, random, found)
    grid[cell] = 0
    if (solutions >= limit) break
  }
  return solutions
}

export const countSolutions = (grid: Grid, limit = 2) => search([...grid], limit)

/** A puzzle with exactly one solution. Clues are removed in random order while the solution stays unique. */
export const generate = (clues: number, random: () => number = Math.random) => {
  const found: { grid?: Grid } = {}
  search(Array<number>(81).fill(0), 1, random, found)
  const solution = found.grid!
  const puzzle = [...solution]
  let left = 81
  for (const cell of shuffle([...puzzle.keys()], random)) {
    if (left <= clues) break
    const digit = puzzle[cell]
    puzzle[cell] = 0
    if (countSolutions(puzzle) === 1) left -= 1
    else puzzle[cell] = digit
  }
  return { puzzle, solution }
}

export const hasClash = (grid: Grid, cell: number) => grid[cell] !== 0 && PEERS[cell].some((p) => grid[p] === grid[cell])
export const isSolved = (grid: Grid) => grid.every((digit, cell) => digit !== 0 && !hasClash(grid, cell))
