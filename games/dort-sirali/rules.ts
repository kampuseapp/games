// Dört Sıralı: seven columns, six rows; a piece falls to the lowest empty place, and four in a row wins.
import { defineRules, refuse } from '@kampuse/games-kit/rules'

export const COLS = 7
export const ROWS = 6

/** A place on the board: side 0's piece, side 1's, or empty. Row by row, from the top. */
export type Cell = 0 | 1 | null
export type State = {
  cells: Cell[]
  next: 0 | 1
  /** The places that won. */
  line: number[] | null
  last: number | null
  winners: number[] | null
  /** Whose clock ran out just now: a column was picked for them. */
  late: 0 | 1 | null
}
export type Move = { col: number }
export type View = { cells: Cell[]; line: number[] | null; last: number | null }

/** Every four places in a row that there are. */
const FOURS: number[][] = []
for (let r = 0; r < ROWS; r++)
  for (let c = 0; c < COLS; c++)
    for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
      const [endR, endC] = [r + dr * 3, c + dc * 3]
      if (endR < ROWS && endC >= 0 && endC < COLS) FOURS.push([0, 1, 2, 3].map((n) => (r + dr * n) * COLS + c + dc * n))
    }

const openColumns = (cells: Cell[]) => Array.from({ length: COLS }, (_, c) => c).filter((c) => cells[c] === null)

function drop(state: State, side: 0 | 1, col: number): State {
  let row = ROWS - 1
  while (state.cells[row * COLS + col] !== null) row--
  const at = row * COLS + col
  state.cells[at] = side
  state.last = at
  state.late = null
  state.line = FOURS.find((four) => four.includes(at) && four.every((i) => state.cells[i] === side)) ?? null
  if (state.line) state.winners = [side]
  else if (!openColumns(state.cells).length) state.winners = []
  else state.next = side === 0 ? 1 : 0
  return state
}

export default defineRules<State, Move, View>({
  setup: (ctx) => ({ cells: Array<Cell>(COLS * ROWS).fill(null), next: ctx.random() < 0.5 ? 0 : 1, line: null, last: null, winners: null, late: null }),
  turn: (state) => (state.winners ? [] : [state.next]),
  move(state, side, move) {
    const col = move?.col
    if (!Number.isInteger(col) || col < 0 || col >= COLS) return refuse('Pick a column.')
    if (state.cells[col] !== null) return refuse('That column is full.')
    return drop(state, side as 0 | 1, col)
  },
  moves: (state) => openColumns(state.cells).map((col) => ({ col })),
  view: ({ cells, line, last }) => ({ cells, line, last }),
  result: (state) => (state.winners ? { winners: state.winners } : null),
  // For robots: every four still open to one side alone is worth more the fuller it is, and the other side's a little more than one's own.
  good(state, side) {
    if (state.winners) return state.winners.includes(side) ? 10_000 : state.winners.length ? -10_000 : 0
    let sum = 0
    for (const four of FOURS) {
      const mine = four.filter((i) => state.cells[i] === side).length
      const theirs = four.filter((i) => state.cells[i] !== null).length - mine
      if (!theirs) sum += [0, 1, 6, 40][mine]
      else if (!mine) sum -= [0, 1, 7, state.next === side ? 60 : 900][theirs]
    }
    return sum
  },
  timeout(state, side, ctx) {
    const open = openColumns(state.cells)
    const next = drop(state, side as 0 | 1, open[Math.floor(ctx.random() * open.length)])
    next.late = side as 0 | 1
    return next
  },
  say: (state) => (state.late === null ? null : { text: 'Time ran out for {who}: a column was picked for them.', vars: { who: `{p${state.late}}` } }),
  leave(state, side) {
    state.winners = [side === 0 ? 1 : 0]
    return state
  },
})
