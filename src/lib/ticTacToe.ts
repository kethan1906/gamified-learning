/** Tic-tac-toe rules and an opponent. The player is X. */
export type Mark = 'X' | 'O' | null
export type Board = Mark[]

const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]]

export const winningLine = (board: Board) => LINES.find(([a, b, c]) => board[a] && board[a] === board[b] && board[a] === board[c]) ?? null
export const emptyCells = (board: Board) => board.flatMap((mark, i) => (mark ? [] : [i]))
export const outcome = (board: Board): 'X' | 'O' | 'draw' | null => {
  const line = winningLine(board)
  if (line) return board[line[0]]
  return emptyCells(board).length ? null : 'draw'
}
export const place = (board: Board, cell: number, mark: Mark) => board.map((m, i) => (i === cell ? mark : m))

/** Minimax value for O. Quicker wins and slower losses score higher. */
const value = (board: Board, turn: 'X' | 'O', depth: number): number => {
  const result = outcome(board)
  if (result === 'O') return 10 - depth
  if (result === 'X') return depth - 10
  if (result === 'draw') return 0
  const values = emptyCells(board).map((cell) => value(place(board, cell, turn), turn === 'O' ? 'X' : 'O', depth + 1))
  return turn === 'O' ? Math.max(...values) : Math.min(...values)
}

export const bestMove = (board: Board) => {
  const scored = emptyCells(board).map((cell) => ({ cell, score: value(place(board, cell, 'O'), 'X', 1) }))
  return scored.reduce((best, move) => (move.score > best.score ? move : best)).cell
}

/** The easy opponent plays a random move four times out of ten. */
export const easyMove = (board: Board, random: () => number = Math.random) => {
  const cells = emptyCells(board)
  return random() < 0.4 ? cells[Math.floor(random() * cells.length)] : bestMove(board)
}
