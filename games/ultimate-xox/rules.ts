// Nine boards of XOX in a board of XOX. The square picked is the board the other side plays on next.
import { defineRules, refuse } from '@kampuse/games-kit/rules'

type Side = 0 | 1
/** Who has a small board: a side, 'draw' when it is full with nobody's three, or null while it is played on. */
export type Claim = Side | 'draw' | null
export type State = {
  /** The 81 squares, board by board. */
  cells: (Side | null)[]
  boards: Claim[]
  next: Side
  /** The board that must be played on; null: any that is not finished. */
  on: number | null
  last: number | null
  line: number[] | null
  late: Side | null
  winners: number[] | null
}
export type Move = { board: number; cell: number }
export type View = { cells: (Side | null)[]; boards: Claim[]; on: number | null; last: number | null; line: number[] | null }

const ROWS = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]]
const NINE = [0, 1, 2, 3, 4, 5, 6, 7, 8]

const three = (of: (i: number) => unknown, side: Side) => ROWS.find((row) => row.every((i) => of(i) === side)) ?? null

function open(state: State): Move[] {
  return NINE.flatMap((board) =>
    state.boards[board] !== null || (state.on !== null && state.on !== board) ? [] : NINE.flatMap((cell) => (state.cells[board * 9 + cell] === null ? [{ board, cell }] : [])),
  )
}

function mark(state: State, side: Side, { board, cell }: Move): State {
  const at = board * 9 + cell
  state.cells[at] = side
  state.last = at
  state.late = null
  if (three((i) => state.cells[board * 9 + i], side)) state.boards[board] = side
  else if (NINE.every((i) => state.cells[board * 9 + i] !== null)) state.boards[board] = 'draw'
  state.line = three((i) => state.boards[i], side)
  state.on = state.boards[cell] === null ? cell : null
  if (state.line) state.winners = [side]
  else if (state.boards.every((b) => b !== null)) {
    // Every board finished and no three in a row: more boards wins.
    const [a, b] = [0, 1].map((s) => state.boards.filter((x) => x === s).length)
    state.winners = a === b ? [] : [a > b ? 0 : 1]
  } else state.next = side === 0 ? 1 : 0
  if (state.winners) state.on = null
  return state
}

/** How near a side is to three in a row, less how near the other one is. */
function promise(of: (i: number) => unknown, side: number): number {
  let sum = 0
  for (const row of ROWS) {
    const mine = row.filter((i) => of(i) === side).length
    const free = row.filter((i) => of(i) === null).length
    if (mine + free === 3) sum += [0, 1, 4, 0][mine]
    if (!mine) sum -= row.some((i) => of(i) === 'draw') ? 0 : [0, 1, 4, 0][3 - free]
  }
  return sum
}

export default defineRules<State, Move, View>({
  setup: (ctx) => ({ cells: Array<Side | null>(81).fill(null), boards: Array<Claim>(9).fill(null), next: ctx.random() < 0.5 ? 0 : 1, on: null, last: null, line: null, late: null, winners: null }),
  turn: (state) => (state.winners ? [] : [state.next]),
  move(state, side, move) {
    const { board, cell } = move ?? {}
    if (!NINE.includes(board) || !NINE.includes(cell)) return refuse('Pick a square.')
    if (state.boards[board] !== null) return refuse('That board is finished.')
    if (state.on !== null && state.on !== board) return refuse('Play on the lit board.')
    if (state.cells[board * 9 + cell] !== null) return refuse('That square is taken.')
    return mark(state, side as Side, { board, cell })
  },
  moves: (state) => open(state),
  view: ({ cells, boards, on, last, line }) => ({ cells, boards, on, last, line }),
  result: (state) => (state.winners ? { winners: state.winners } : null),
  scores: (state) => [0, 1].map((s) => state.boards.filter((b) => b === s).length),
  good(state, side) {
    const boards = [0, 1].map((s) => state.boards.filter((b) => b === s).length)
    let sum = promise((i) => state.boards[i], side) * 14 + (boards[side] - boards[1 - side]) * 24
    // The middle board, then the corners, are in more rows of three.
    for (const b of NINE) if (state.boards[b] === null) sum += promise((i) => state.cells[b * 9 + i], side) * (b === 4 ? 2 : b % 2 ? 1 : 1.5)
    return sum + (state.on === null && !state.winners ? (state.next === side ? 12 : -12) : 0)
  },
  timeout(state, side, ctx) {
    const list = open(state)
    const next = mark(state, side as Side, list[Math.floor(ctx.random() * list.length)])
    next.late = side as Side
    return next
  },
  say(state, side) {
    if (state.late !== null) return { text: 'Time ran out for {who}: a square was picked for them.', vars: { who: `{p${state.late}}` } }
    return state.on === null && state.last !== null && state.next === side ? 'Play on any board.' : null
  },
  leave(state, side) {
    state.winners = [1 - side]
    state.on = null
    return state
  },
})
