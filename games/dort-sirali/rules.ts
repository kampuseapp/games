// Dört Sıralı (Connect Four) rules: 7 columns x 6 rows, gravity drop, 4-in-a-row wins.
import { defineRules, refuse } from '@kampuse/games-kit/rules'

export const COLS = 7
export const ROWS = 6
export const CELL_COUNT = COLS * ROWS

/** A slot on the board: side 0 (red), side 1 (yellow), or empty. */
export type Disc = 0 | 1 | null

export type State = {
  cells: Disc[]
  /** Whose move it is. */
  next: 0 | 1
  /** The 4 cell indices that won, once someone has 4 in a row. */
  winLine: number[] | null
  /** Index of the most recently dropped disc, for UI feedback. */
  lastCell: number | null
  /** Who won ([] for a draw), once the game is over. */
  winners: number[] | null
}

/** What a screen sends: the column to drop a disc into (0..6). */
export type Move = { col: number }

/** What everyone sees: open board, winning line, and last dropped cell. */
export type View = {
  cells: Disc[]
  winLine: number[] | null
  lastCell: number | null
}

const DIRECTIONS: readonly [number, number][] = [
  [0, 1],  // horizontal
  [1, 0],  // vertical
  [1, 1],  // diagonal down-right
  [1, -1], // diagonal down-left
]

function findWinLine(cells: Disc[], side: 0 | 1): number[] | null {
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (cells[r * COLS + c] !== side) continue
      for (const [dr, dc] of DIRECTIONS) {
        const endR = r + dr * 3
        const endC = c + dc * 3
        if (endR < 0 || endR >= ROWS || endC < 0 || endC >= COLS) continue
        const line = [
          r * COLS + c,
          (r + dr) * COLS + (c + dc),
          (r + dr * 2) * COLS + (c + dc * 2),
          endR * COLS + endC,
        ]
        if (line.every((idx) => cells[idx] === side)) return line
      }
    }
  }
  return null
}

function lowestEmptyRow(cells: Disc[], col: number): number {
  for (let r = ROWS - 1; r >= 0; r--) {
    if (cells[r * COLS + col] === null) return r
  }
  return -1
}

function dropDisc(state: State, side: 0 | 1, col: number): State {
  const row = lowestEmptyRow(state.cells, col)
  const cell = row * COLS + col
  state.cells[cell] = side
  state.lastCell = cell

  const winLine = findWinLine(state.cells, side)
  if (winLine) {
    state.winLine = winLine
    state.winners = [side]
  } else if (state.cells.every((c) => c !== null)) {
    state.winners = []
  } else {
    state.next = side === 0 ? 1 : 0
  }
  return state
}

function openColumns(cells: Disc[]): number[] {
  const cols: number[] = []
  for (let c = 0; c < COLS; c++) {
    if (cells[c] === null) cols.push(c)
  }
  return cols
}

export default defineRules<State, Move, View>({
  setup: (ctx) => ({
    cells: Array<Disc>(CELL_COUNT).fill(null),
    next: ctx.random() < 0.5 ? 0 : 1,
    winLine: null,
    lastCell: null,
    winners: null,
  }),

  turn: (state) => (state.winners ? [] : [state.next]),

  move(state, side, move) {
    const col = typeof move === 'object' && move !== null ? move.col : undefined
    if (typeof col !== 'number' || !Number.isInteger(col) || col < 0 || col >= COLS) {
      return refuse('Pick a column.')
    }
    if (lowestEmptyRow(state.cells, col) === -1) {
      return refuse('That column is full.')
    }
    return dropDisc(state, side as 0 | 1, col)
  },

  moves: (state, side) => {
    if (state.winners || side !== state.next) return []
    return openColumns(state.cells).map((col) => ({ col }))
  },

  view: (state) => ({
    cells: state.cells,
    winLine: state.winLine,
    lastCell: state.lastCell,
  }),

  result: (state) => (state.winners ? { winners: state.winners } : null),

  timeout(state, side, ctx) {
    const cols = openColumns(state.cells)
    const col = cols[Math.floor(ctx.random() * cols.length)]
    return dropDisc(state, side as 0 | 1, col)
  },

  leave(state, side) {
    state.winners = [side === 0 ? 1 : 0]
    return state
  },
})
