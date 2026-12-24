// Ultimate XOX: Kampuse runs these rules so a changed screen cannot cheat.
import { defineRules, refuse } from '@kampuse/games-kit/rules'

/** A square: side 0's X, side 1's O, or empty. */
type Mark = 0 | 1 | null
/** A small board: won by a side, drawn (-1), or still open. */
type Claim = 0 | 1 | -1 | null

export type State = {
  /** 81 squares, board by board: index = board * 9 + cell. */
  cells: Mark[]
  boards: Claim[]
  next: 0 | 1
  /** The small board that must be played, or null when any open board is allowed. */
  forced: number | null
  last: { board: number; cell: number } | null
  /** Winning line of each small board, as cell indexes, once that board is won. */
  boardLines: (number[] | null)[]
  /** The three small boards that won the game. */
  metaLine: number[] | null
  /** Who won ([] for a draw), once the game is over. */
  winners: number[] | null
}

/** What a screen sends: a small board 0–8 and a square 0–8 on that board, row by row. */
export type Move = { board: number; cell: number }

/** Nothing is hidden: both sides see the whole grid. */
export type View = {
  cells: Mark[]
  boards: Claim[]
  forced: number | null
  last: { board: number; cell: number } | null
  boardLines: (number[] | null)[]
  metaLine: number[] | null
}

const LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
]

const CELLS = [0, 1, 2, 3, 4, 5, 6, 7, 8]

function lineOf(at: (i: number) => unknown, side: 0 | 1): number[] | null {
  return LINES.find((line) => line.every((i) => at(i) === side)) ?? null
}

function boardOpen(state: State, board: number): boolean {
  return state.boards[board] === null
}

function legalMoves(state: State): Move[] {
  if (state.winners) return []
  const boards = state.forced === null ? CELLS : [state.forced]
  const out: Move[] = []
  for (const board of boards) {
    if (!boardOpen(state, board)) continue
    for (const cell of CELLS) {
      if (state.cells[board * 9 + cell] === null) out.push({ board, cell })
    }
  }
  return out
}

function play(state: State, side: 0 | 1, board: number, cell: number): State {
  state.cells[board * 9 + cell] = side
  state.last = { board, cell }

  const won = lineOf((i) => state.cells[board * 9 + i], side)
  if (won) {
    state.boards[board] = side
    state.boardLines[board] = won
  } else if (CELLS.every((i) => state.cells[board * 9 + i] !== null)) {
    state.boards[board] = -1
  }

  const meta = lineOf((i) => state.boards[i], side)
  if (meta) {
    state.metaLine = meta
    state.winners = [side]
    state.forced = null
    return state
  }

  if (state.boards.every((claim) => claim !== null)) {
    state.winners = []
    state.forced = null
    return state
  }

  state.next = side === 0 ? 1 : 0
  // The square you marked names the board the other side must play. A closed board frees them.
  state.forced = boardOpen(state, cell) ? cell : null
  return state
}

export default defineRules<State, Move, View>({
  setup: (ctx) => ({
    cells: Array<Mark>(81).fill(null),
    boards: Array<Claim>(9).fill(null),
    next: ctx.random() < 0.5 ? 0 : 1,
    forced: null,
    last: null,
    boardLines: Array<number[] | null>(9).fill(null),
    metaLine: null,
    winners: null,
  }),

  turn: (state) => (state.winners ? [] : [state.next]),

  move(state, side, move) {
    const raw = typeof move === 'object' && move !== null ? (move as Move) : null
    const board = raw?.board
    const cell = raw?.cell
    if (
      typeof board !== 'number' || typeof cell !== 'number' ||
      !Number.isInteger(board) || !Number.isInteger(cell) ||
      board < 0 || board > 8 || cell < 0 || cell > 8
    ) {
      return refuse('Pick a square.')
    }
    if (state.forced !== null && state.forced !== board) return refuse('Play in the highlighted board.')
    if (!boardOpen(state, board)) return refuse('That board is closed.')
    if (state.cells[board * 9 + cell] !== null) return refuse('That square is taken.')
    return play(state, side as 0 | 1, board, cell)
  },

  moves: (state) => legalMoves(state),

  view: (state) => ({
    cells: state.cells,
    boards: state.boards,
    forced: state.forced,
    last: state.last,
    boardLines: state.boardLines,
    metaLine: state.metaLine,
  }),

  result: (state) => (state.winners ? { winners: state.winners } : null),

  timeout(state, side, ctx) {
    const list = legalMoves(state)
    if (!list.length) {
      state.winners = []
      state.forced = null
      return state
    }
    const pick = list[Math.floor(ctx.random() * list.length)]
    return play(state, side as 0 | 1, pick.board, pick.cell)
  },

  leave(state, side) {
    state.winners = [side === 0 ? 1 : 0]
    state.forced = null
    return state
  },
})
