// Two in one minefield, seven squares by seven. It begins with a patch open already, nobody's, so the first turn is a thought and not a guess.
import { defineRules, refuse, type Ctx } from '@kampuse/games-kit/rules'

export const SIZE = 7
const SQUARES = SIZE * SIZE
const MINES = 9
export const LIVES = 3

export type State = {
  mines: boolean[]
  /** Who opened each square: a side, -1 for the patch it began with, null while it is closed. */
  by: (number | null)[]
  hits: [number, number]
  next: 0 | 1
  last: number | null
  late: 0 | 1 | null
  winners: number[] | null
}
export type Move = { square: number }
/** An open square is the number of mines round it, or 'mine'. The mines not found are shown when it is over. */
export type View = { squares: (number | 'mine' | null)[]; by: (number | null)[]; hits: [number, number]; last: number | null; rest: number[] }

export const around = Array.from({ length: SQUARES }, (_, i) =>
  [-1, 0, 1].flatMap((dr) => [-1, 0, 1].flatMap((dc) => {
    const [r, c] = [Math.floor(i / SIZE) + dr, (i % SIZE) + dc]
    return (dr || dc) && r >= 0 && r < SIZE && c >= 0 && c < SIZE ? [r * SIZE + c] : []
  })),
)
const near = (mines: boolean[], i: number) => around[i].filter((j) => mines[j]).length

/** Opens a safe square, and round it as long as there is no mine near. */
function spread(state: State, from: number, who: number) {
  const queue = [from]
  while (queue.length) {
    const i = queue.pop()!
    if (state.by[i] !== null) continue
    state.by[i] = who
    if (!near(state.mines, i)) queue.push(...around[i])
  }
}
const points = (state: State, side: number) => state.by.filter((b, i) => b === side && !state.mines[i]).length
const closed = (state: State) => state.by.flatMap((b, i) => (b === null ? [i] : []))

function field(ctx: Ctx): State {
  let state: State
  let open: number
  let tries = 0
  do {
    const mines = Array<boolean>(SQUARES).fill(false)
    for (let left = MINES; left > 0; ) {
      const i = Math.floor(ctx.random() * SQUARES)
      if (mines[i]) continue
      mines[i] = true
      left--
    }
    state = { mines, by: Array<number | null>(SQUARES).fill(null), hits: [0, 0], next: ctx.random() < 0.5 ? 0 : 1, last: null, late: null, winners: null }
    const clear = mines.flatMap((mine, i) => (!mine && !near(mines, i) ? [i] : []))
    if (clear.length) spread(state, clear[Math.floor(ctx.random() * clear.length)], -1)
    open = SQUARES - closed(state).length
    // A patch of a fair size: something to read, and most of the field still to play for.
  } while ((open < 6 || open > 14) && tries++ < 60)
  return state
}

function step(state: State, side: 0 | 1, square: number): State {
  state.last = square
  state.late = null
  if (state.mines[square]) {
    state.by[square] = side
    state.hits[side]++
  } else spread(state, square, side)
  const other = side === 0 ? 1 : 0
  if (state.hits[side] >= LIVES) state.winners = [other]
  else if (closed(state).every((i) => state.mines[i])) {
    // Level on points: whoever stepped on fewer mines.
    const ahead = points(state, side) - points(state, other) || state.hits[other] - state.hits[side]
    state.winners = ahead ? [ahead > 0 ? side : other] : []
  } else state.next = other
  return state
}

/** How likely each closed square is to be a mine, from the open numbers alone: 0 and 1 are certain. */
function risks(state: State): Map<number, number> {
  const sure = new Map<number, 0 | 1>()
  const rows = state.by.flatMap((b, i) => (b === null || state.mines[i] ? [] : [{ left: near(state.mines, i) - around[i].filter((j) => state.by[j] !== null && state.mines[j]).length, of: around[i].filter((j) => state.by[j] === null) }]))
  for (let again = true; again; ) {
    again = false
    for (const row of rows) {
      const open = row.of.filter((i) => !sure.has(i))
      const left = row.left - row.of.filter((i) => sure.get(i) === 1).length
      if (!open.length || (left !== 0 && left !== open.length)) continue
      for (const i of open) sure.set(i, left === 0 ? 0 : 1)
      again = true
    }
  }
  const all = closed(state)
  const found = state.hits[0] + state.hits[1] + [...sure.values()].filter((v) => v === 1).length
  const rest = all.length - sure.size
  return new Map(all.map((i) => {
    const known = sure.get(i)
    if (known !== undefined) return [i, known]
    const says = rows.filter((row) => row.of.includes(i)).map((row) => (row.left - row.of.filter((j) => sure.get(j) === 1).length) / row.of.filter((j) => !sure.has(j)).length)
    return [i, says.length ? Math.max(...says) : (MINES - found) / Math.max(1, rest)]
  }))
}

export default defineRules<State, Move, View>({
  setup: field,
  turn: (state) => (state.winners ? [] : [state.next]),
  move(state, side, move) {
    const square = move?.square
    if (!Number.isInteger(square) || square < 0 || square >= SQUARES) return refuse('Pick a square.')
    if (state.by[square] !== null) return refuse('That square is open.')
    return step(state, side as 0 | 1, square)
  },
  moves: (state) => closed(state).map((square) => ({ square })),
  view: ({ mines, by, hits, last, winners }) => ({
    squares: by.map((b, i) => (b === null ? null : mines[i] ? 'mine' : near(mines, i))),
    by,
    hits,
    last,
    rest: winners ? mines.flatMap((mine, i) => (mine && by[i] === null ? [i] : [])) : [],
  }),
  result: (state) => (state.winners ? { winners: state.winners } : null),
  scores: (state) => [points(state, 0), points(state, 1)],
  // A robot reads the numbers as anybody can. The middle one is now and then careless, the weak one often.
  bot(state, _side, level, ctx) {
    const list = [...risks(state)]
    const careless = ctx.random() < { low: 0.6, mid: 0.2, high: 0 }[level]
    const pool = careless ? list.filter(([, risk]) => risk < 1) : list
    const least = Math.min(...pool.map(([, risk]) => risk))
    const good = careless ? pool : pool.filter(([, risk]) => risk <= least + 0.001)
    return good.length ? { square: good[Math.floor(ctx.random() * good.length)][0] } : null
  },
  timeout(state, side, ctx) {
    const list = closed(state)
    const next = step(state, side as 0 | 1, list[Math.floor(ctx.random() * list.length)])
    next.late = side as 0 | 1
    return next
  },
  say(state, side) {
    if (state.late !== null) return { text: 'Time ran out for {who}: a square was opened for them.', vars: { who: `{p${state.late}}` } }
    if (state.last === null || !state.mines[state.last]) return null
    const who = state.by[state.last]
    return who === side ? 'You stepped on a mine.' : { text: '{who} stepped on a mine.', vars: { who: `{p${who}}` } }
  },
  leave(state, side) {
    state.winners = [1 - side]
    return state
  },
})
