import { describe, expect, test } from 'vitest'
import { countSolutions, generate, hasClash, isSolved } from '../src/lib/sudoku'
import { bestMove, easyMove, emptyCells, outcome, place, winningLine, type Board } from '../src/lib/ticTacToe'

const EMPTY: Board = Array(9).fill(null)

/** Small seeded generator so failures can be reproduced. */
const seeded = (seed: number) => () => {
  seed = (seed * 1103515245 + 12345) % 2147483648
  return seed / 2147483648
}

describe('tic-tac-toe', () => {
  test('rows, columns, diagonals and draws are recognised', () => {
    expect(winningLine(['X', 'X', 'X', null, 'O', 'O', null, null, null])).toEqual([0, 1, 2])
    expect(outcome(['O', 'X', 'X', null, 'O', 'X', null, null, 'O'])).toBe('O')
    expect(outcome(['X', 'O', 'X', 'X', 'O', 'O', 'O', 'X', 'X'])).toBe('draw')
    expect(outcome(EMPTY)).toBeNull()
  })

  test('the computer takes a win before it blocks', () => {
    expect(bestMove(['O', 'O', null, 'X', 'X', null, null, null, null])).toBe(2)
    expect(bestMove(['X', 'X', null, null, 'O', null, null, null, null])).toBe(2)
  })

  test('the hard opponent never loses, whatever the player does', () => {
    const explore = (board: Board): void => {
      for (const cell of emptyCells(board)) {
        const afterPlayer = place(board, cell, 'X')
        expect(outcome(afterPlayer)).not.toBe('X')
        if (outcome(afterPlayer)) continue
        const afterReply = place(afterPlayer, bestMove(afterPlayer), 'O')
        if (!outcome(afterReply)) explore(afterReply)
      }
    }
    explore(EMPTY)
  })

  test('the easy opponent only plays legal moves', () => {
    const random = seeded(3)
    for (let i = 0; i < 50; i += 1) expect(easyMove(['X', null, 'O', 'X', null, null, null, 'O', 'X'], random)).toBeOneOf([1, 4, 5, 6])
  })
})

describe('sudoku', () => {
  test.each([1, 2, 3])('puzzle %i has one solution, which keeps every clue', (seed) => {
    const { puzzle, solution } = generate(32, seeded(seed))
    expect(isSolved(solution)).toBe(true)
    expect(countSolutions(puzzle)).toBe(1)
    expect(puzzle.filter(Boolean).length).toBeLessThanOrEqual(40)
    puzzle.forEach((digit, i) => digit && expect(digit).toBe(solution[i]))
  })

  test('clashes and unfinished grids are detected', () => {
    const { solution } = generate(40, seeded(9))
    const wrong = [...solution]
    wrong[0] = solution[1]
    expect(hasClash(wrong, 0)).toBe(true)
    expect(isSolved(wrong)).toBe(false)
    expect(isSolved([0, ...solution.slice(1)])).toBe(false)
    expect(countSolutions(Array(81).fill(0))).toBe(2)
  })
})
