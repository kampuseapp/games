// Nokta ve Kutu (Dots & Boxes) rules: 4×4 boxes (5×5 dots, 40 edges) for 2–4 players.
import { defineRules, refuse } from '@kampuse/games-kit/rules'

const GRID = 4
const HORIZONTAL_COUNT = (GRID + 1) * GRID // 20
const TOTAL_EDGES = HORIZONTAL_COUNT * 2 // 40
const TOTAL_BOXES = GRID * GRID // 16

/** The 4 edge indices [top, right, bottom, left] around each box 0..15. */
const BOX_EDGES: readonly [number, number, number, number][] = Array.from({ length: TOTAL_BOXES }, (_, b) => {
  const br = Math.floor(b / GRID)
  const bc = b % GRID
  const top = br * GRID + bc
  const bottom = (br + 1) * GRID + bc
  const left = HORIZONTAL_COUNT + br * (GRID + 1) + bc
  const right = left + 1
  return [top, right, bottom, left]
})

/** For each edge 0..39, the 1 or 2 adjacent box indices 0..15. */
const EDGE_BOXES: readonly number[][] = Array.from({ length: TOTAL_EDGES }, (_, e) => {
  const boxes: number[] = []
  if (e < HORIZONTAL_COUNT) {
    const r = Math.floor(e / GRID)
    const c = e % GRID
    if (r > 0) boxes.push((r - 1) * GRID + c)
    if (r < GRID) boxes.push(r * GRID + c)
  } else {
    const v = e - HORIZONTAL_COUNT
    const r = Math.floor(v / (GRID + 1))
    const c = v % (GRID + 1)
    if (c > 0) boxes.push(r * GRID + (c - 1))
    if (c < GRID) boxes.push(r * GRID + c)
  }
  return boxes
})

export type State = {
  /** Owner side (0..3) of each edge 0..39, or null if undrawn. */
  edges: (number | null)[]
  /** Owner side (0..3) of each box 0..15, or null if unclaimed. */
  boxes: (number | null)[]
  /** Claimed box count per player. */
  scores: number[]
  /** Whether each side is still at the table. */
  active: boolean[]
  /** Side whose turn it currently is. */
  next: number
  /** Most recently drawn edge index, or null. */
  lastEdge: number | null
  /** Winning sides ([] on a tie), or null while the game continues. */
  winners: number[] | null
}

export type Move = { edge: number }

export type View = {
  edges: (number | null)[]
  boxes: (number | null)[]
  scores: number[]
  active: boolean[]
  lastEdge: number | null
}

function nextActive(active: boolean[], from: number): number {
  const n = active.length
  for (let i = 1; i <= n; i++) {
    const side = (from + i) % n
    if (active[side]) return side
  }
  return from
}

function resolveWinners(scores: number[], active: boolean[]): number[] {
  const remaining = active.flatMap((a, i) => (a ? [i] : []))
  if (remaining.length === 0) return []
  const best = Math.max(...remaining.map((s) => scores[s]))
  const leaders = remaining.filter((s) => scores[s] === best)
  return leaders.length === 1 ? leaders : []
}

function drawEdge(state: State, side: number, edge: number): State {
  state.edges[edge] = side
  state.lastEdge = edge

  let claimed = 0
  for (const box of EDGE_BOXES[edge]) {
    if (state.boxes[box] !== null) continue
    if (BOX_EDGES[box].every((e) => state.edges[e] !== null)) {
      state.boxes[box] = side
      state.scores[side] += 1
      claimed += 1
    }
  }

  if (state.boxes.every((b) => b !== null)) {
    state.winners = resolveWinners(state.scores, state.active)
  } else if (claimed === 0) {
    state.next = nextActive(state.active, side)
  }
  // If claimed > 0 and game is not over, side keeps the turn.
  return state
}

export default defineRules<State, Move, View>({
  setup: (ctx) => ({
    edges: Array<number | null>(TOTAL_EDGES).fill(null),
    boxes: Array<number | null>(TOTAL_BOXES).fill(null),
    scores: Array<number>(ctx.players).fill(0),
    active: Array<boolean>(ctx.players).fill(true),
    next: Math.floor(ctx.random() * ctx.players),
    lastEdge: null,
    winners: null,
  }),

  turn: (state) => (state.winners !== null ? [] : [state.next]),

  move(state, side, move) {
    if (state.winners !== null) return refuse('The game is over.')
    const edge = typeof move === 'object' && move !== null ? move.edge : undefined
    if (typeof edge !== 'number' || !Number.isInteger(edge) || edge < 0 || edge >= TOTAL_EDGES) {
      return refuse('Pick an edge.')
    }
    if (state.edges[edge] !== null) return refuse('That edge is taken.')
    return drawEdge(state, side, edge)
  },

  moves(state, side) {
    if (state.winners !== null || state.next !== side) return []
    const list: Move[] = []
    for (let i = 0; i < TOTAL_EDGES; i++) {
      if (state.edges[i] === null) list.push({ edge: i })
    }
    return list
  },

  view: (state) => ({
    edges: state.edges,
    boxes: state.boxes,
    scores: state.scores,
    active: state.active,
    lastEdge: state.lastEdge,
  }),

  result: (state) => (state.winners !== null ? { winners: state.winners } : null),

  timeout(state, side, ctx) {
    const free: number[] = []
    for (let i = 0; i < TOTAL_EDGES; i++) {
      if (state.edges[i] === null) free.push(i)
    }
    if (free.length === 0) return state
    const pick = free[Math.floor(ctx.random() * free.length)]
    return drawEdge(state, side, pick)
  },

  leave(state, side) {
    if (state.winners !== null || !state.active[side]) return state
    state.active[side] = false
    const remaining = state.active.flatMap((a, i) => (a ? [i] : []))
    if (remaining.length === 1) {
      state.winners = remaining
    } else if (remaining.length === 0) {
      state.winners = []
    } else if (state.next === side) {
      state.next = nextActive(state.active, side)
    }
    return state
  },
})
