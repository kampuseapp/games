// Dots and Boxes, four boxes by four. The lines are numbered: 0 to 19 lie flat (row by row), 20 to 39 stand (row by row).
import { defineRules, refuse } from '@kampuse/games-kit/rules'

export const SIZE = 4
const FLAT = SIZE * (SIZE + 1)
export const LINES = FLAT * 2

/** The four lines round each box. */
export const AROUND = Array.from({ length: SIZE * SIZE }, (_, box) => {
  const row = Math.floor(box / SIZE)
  const col = box % SIZE
  const left = FLAT + row * (SIZE + 1) + col
  return [row * SIZE + col, (row + 1) * SIZE + col, left, left + 1]
})

type Owner = number | null
export type State = {
  lines: Owner[]
  boxes: Owner[]
  next: number
  /** Who is still playing, by side. */
  here: boolean[]
  last: number | null
  /** Whoever has just taken a box, and so plays again. */
  again: boolean
  late: number | null
  winners: number[] | null
}
export type Move = { line: number }
export type View = { lines: Owner[]; boxes: Owner[]; last: number | null }

const count = (state: State, side: number) => state.boxes.filter((b) => b === side).length
const open = (state: State) => state.lines.flatMap((owner, i) => (owner === null ? [i] : []))
const sides = (state: State) => state.here.flatMap((here, side) => (here ? [side] : []))

/** The next side still playing. */
function after(state: State, side: number): number {
  const n = state.here.length
  for (let i = 1; i <= n; i++) if (state.here[(side + i) % n]) return (side + i) % n
  return side
}

/** Most boxes wins, and two level at the top win together; all level is a draw. */
function best(state: State): number[] {
  const playing = sides(state)
  const most = Math.max(...playing.map((s) => count(state, s)))
  const top = playing.filter((s) => count(state, s) === most)
  return top.length === playing.length && playing.length > 1 ? [] : top
}

function draw(state: State, side: number, line: number): State {
  state.lines[line] = side
  state.last = line
  state.late = null
  const closed = AROUND.flatMap((round, box) => (state.boxes[box] === null && round.every((i) => state.lines[i] !== null) ? [box] : []))
  for (const box of closed) state.boxes[box] = side
  state.again = closed.length > 0
  if (state.boxes.every((b) => b !== null)) state.winners = best(state)
  else if (!closed.length) state.next = after(state, side)
  return state
}

export default defineRules<State, Move, View>({
  setup: (ctx) => ({
    lines: Array<Owner>(LINES).fill(null),
    boxes: Array<Owner>(SIZE * SIZE).fill(null),
    next: Math.floor(ctx.random() * ctx.players),
    here: Array<boolean>(ctx.players).fill(true),
    last: null,
    again: false,
    late: null,
    winners: null,
  }),
  turn: (state) => (state.winners ? [] : [state.next]),
  move(state, side, move) {
    const line = move?.line
    if (!Number.isInteger(line) || line < 0 || line >= LINES) return refuse('Tap between two dots.')
    if (state.lines[line] !== null) return refuse('That line is drawn already.')
    return draw(state, side, line)
  },
  moves: (state) => open(state).map((line) => ({ line })),
  view: ({ lines, boxes, last }) => ({ lines, boxes, last }),
  result: (state) => (state.winners ? { winners: state.winners } : null),
  scores: (state) => state.here.map((_, side) => count(state, side)),
  // For robots: boxes taken, and the ones with a single side missing: good for whoever is to play, bad to have left to somebody else.
  good(state, side) {
    const others = sides(state).filter((s) => s !== side)
    const ahead = count(state, side) - Math.max(0, ...others.map((s) => count(state, s)))
    const ready = AROUND.filter((round) => round.filter((i) => state.lines[i] === null).length === 1).length
    return ahead * 10 + ready * (state.next === side ? 9 : -9)
  },
  timeout(state, side, ctx) {
    const list = open(state)
    const next = draw(state, side, list[Math.floor(ctx.random() * list.length)])
    next.late = side
    return next
  },
  say(state, side) {
    if (state.late !== null) return { text: 'Time ran out for {who}: a line was drawn for them.', vars: { who: `{p${state.late}}` } }
    return state.again && state.next === side ? 'You took a box: play again.' : null
  },
  leave(state, side) {
    state.here[side] = false
    const left = sides(state)
    if (left.length < 2) state.winners = left
    else if (state.next === side) {
      state.next = after(state, side)
      state.again = false
    }
    return state
  },
})
