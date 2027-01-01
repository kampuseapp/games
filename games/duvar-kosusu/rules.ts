import { defineRules, refuse } from '@kampuse/games-kit/rules'

export const BOARD_SIZE = 7
export const WALL_GRID = BOARD_SIZE - 1
export const INITIAL_WALLS = 6

export type Side = 0 | 1
export type Pos = { r: number; c: number }
export type WallDir = 'h' | 'v'
export type Wall = { r: number; c: number; dir: WallDir }

export type State = {
  pos: [Pos, Pos]
  wallsLeft: [number, number]
  walls: Wall[]
  next: Side
  winners: number[] | null
}

export type Move =
  | { kind: 'step'; r: number; c: number }
  | { kind: 'wall'; r: number; c: number; dir: WallDir }

export type View = {
  pos: [Pos, Pos]
  wallsLeft: [number, number]
  walls: Wall[]
  legalSteps: Pos[]
}

const ORTHO: readonly [number, number][] = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
]

export const goalRow = (side: Side): number => (side === 0 ? 0 : BOARD_SIZE - 1)

const inBoard = (r: number, c: number): boolean =>
  r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE

const isIntInRange = (n: unknown, min: number, max: number): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= min && n <= max

/** Returns true if a wall in `walls` blocks orthogonal movement between adjacent cells (r1,c1) and (r2,c2). */
export function isBlocked(walls: readonly Wall[], r1: number, c1: number, r2: number, c2: number): boolean {
  if (r1 === r2) {
    const c = Math.min(c1, c2)
    for (let i = 0; i < walls.length; i++) {
      const w = walls[i]
      if (w.dir === 'v' && w.c === c && (w.r === r1 || w.r === r1 - 1)) return true
    }
    return false
  }
  const r = Math.min(r1, r2)
  for (let i = 0; i < walls.length; i++) {
    const w = walls[i]
    if (w.dir === 'h' && w.r === r && (w.c === c1 || w.c === c1 - 1)) return true
  }
  return false
}

/** BFS check: returns true if a pawn at `start` can reach `targetRow` given `walls`. */
export function hasPath(walls: readonly Wall[], start: Pos, targetRow: number): boolean {
  if (start.r === targetRow) return true
  const visited = new Uint8Array(BOARD_SIZE * BOARD_SIZE)
  const queue: number[] = [start.r * BOARD_SIZE + start.c]
  visited[queue[0]] = 1
  let head = 0
  while (head < queue.length) {
    const idx = queue[head++]
    const r = (idx / BOARD_SIZE) | 0
    const c = idx % BOARD_SIZE
    for (let i = 0; i < 4; i++) {
      const nr = r + ORTHO[i][0]
      const nc = c + ORTHO[i][1]
      if (!inBoard(nr, nc)) continue
      const nIdx = nr * BOARD_SIZE + nc
      if (visited[nIdx] || isBlocked(walls, r, c, nr, nc)) continue
      if (nr === targetRow) return true
      visited[nIdx] = 1
      queue.push(nIdx)
    }
  }
  return false
}

/** Computes all legal pawn step destinations for `side`, including straight and diagonal jumps. */
export function legalSteps(state: State, side: Side): Pos[] {
  if (state.winners) return []
  const me = state.pos[side]
  const opp = state.pos[side === 0 ? 1 : 0]
  const steps: Pos[] = []

  for (let i = 0; i < 4; i++) {
    const [dr, dc] = ORTHO[i]
    const nr = me.r + dr
    const nc = me.c + dc
    if (!inBoard(nr, nc) || isBlocked(state.walls, me.r, me.c, nr, nc)) continue

    if (nr !== opp.r || nc !== opp.c) {
      steps.push({ r: nr, c: nc })
      continue
    }

    // Adjacent cell holds the opponent: try straight jump first.
    const jr = nr + dr
    const jc = nc + dc
    if (inBoard(jr, jc) && !isBlocked(state.walls, nr, nc, jr, jc)) {
      steps.push({ r: jr, c: jc })
    } else {
      // Straight jump blocked by board edge or wall: allow perpendicular diagonal jumps.
      const perp: readonly [number, number][] = dr !== 0 ? [[0, -1], [0, 1]] : [[-1, 0], [1, 0]]
      for (let j = 0; j < 2; j++) {
        const sr = nr + perp[j][0]
        const sc = nc + perp[j][1]
        if (inBoard(sr, sc) && !isBlocked(state.walls, nr, nc, sr, sc)) {
          steps.push({ r: sr, c: sc })
        }
      }
    }
  }

  return steps
}

function wallConflicts(walls: readonly Wall[], r: number, c: number, dir: WallDir): string | null {
  for (let i = 0; i < walls.length; i++) {
    const w = walls[i]
    if (w.r === r && w.c === c) return 'Wall intersection is occupied.'
    if (dir === 'h' && w.dir === 'h' && w.r === r && Math.abs(w.c - c) === 1) return 'Wall overlaps an existing wall.'
    if (dir === 'v' && w.dir === 'v' && w.c === c && Math.abs(w.r - r) === 1) return 'Wall overlaps an existing wall.'
  }
  return null
}

function canPlaceWall(state: State, r: number, c: number, dir: WallDir): boolean {
  if (wallConflicts(state.walls, r, c, dir)) return false
  const nextWalls = [...state.walls, { r, c, dir }]
  return hasPath(nextWalls, state.pos[0], 0) && hasPath(nextWalls, state.pos[1], BOARD_SIZE - 1)
}

function applyStep(state: State, side: Side, r: number, c: number): State {
  state.pos[side] = { r, c }
  if (r === goalRow(side)) state.winners = [side]
  else state.next = side === 0 ? 1 : 0
  return state
}

function applyWall(state: State, side: Side, r: number, c: number, dir: WallDir): State {
  state.walls.push({ r, c, dir })
  state.wallsLeft[side] -= 1
  state.next = side === 0 ? 1 : 0
  return state
}

export default defineRules<State, Move, View>({
  setup: (ctx) => ({
    pos: [{ r: BOARD_SIZE - 1, c: 3 }, { r: 0, c: 3 }],
    wallsLeft: [INITIAL_WALLS, INITIAL_WALLS],
    walls: [],
    next: ctx.random() < 0.5 ? 0 : 1,
    winners: null,
  }),

  turn: (state) => (state.winners ? [] : [state.next]),

  move(state, side, move) {
    if (typeof move !== 'object' || move === null) return refuse('Invalid move.')
    const s = side as Side

    if (move.kind === 'step') {
      if (!isIntInRange(move.r, 0, BOARD_SIZE - 1) || !isIntInRange(move.c, 0, BOARD_SIZE - 1)) {
        return refuse('Cannot move there.')
      }
      const legal = legalSteps(state, s)
      if (!legal.some((p) => p.r === move.r && p.c === move.c)) {
        return refuse('Cannot move there.')
      }
      return applyStep(state, s, move.r, move.c)
    }

    if (move.kind === 'wall') {
      if (state.wallsLeft[s] <= 0) return refuse('No walls left.')
      if (!isIntInRange(move.r, 0, WALL_GRID - 1) || !isIntInRange(move.c, 0, WALL_GRID - 1)) {
        return refuse('Invalid wall position.')
      }
      if (move.dir !== 'h' && move.dir !== 'v') return refuse('Invalid wall position.')
      const conflict = wallConflicts(state.walls, move.r, move.c, move.dir)
      if (conflict) return refuse(conflict)
      const nextWalls = [...state.walls, { r: move.r, c: move.c, dir: move.dir }]
      if (!hasPath(nextWalls, state.pos[0], 0) || !hasPath(nextWalls, state.pos[1], BOARD_SIZE - 1)) {
        return refuse('Wall blocks all paths.')
      }
      return applyWall(state, s, move.r, move.c, move.dir)
    }

    return refuse('Invalid move.')
  },

  moves(state, side) {
    if (state.winners || side !== state.next) return []
    const s = side as Side
    const out: Move[] = legalSteps(state, s).map((p) => ({ kind: 'step', r: p.r, c: p.c }))
    if (state.wallsLeft[s] > 0) {
      const total = WALL_GRID * WALL_GRID
      const startOffset = (state.walls.length * 7 + state.pos[0].r * 3 + state.pos[1].c) % total
      let added = 0
      for (let k = 0; k < total && added < 12; k++) {
        const idx = (startOffset + k) % total
        const r = (idx / WALL_GRID) | 0
        const c = idx % WALL_GRID
        const dir: WallDir = (k + state.walls.length) % 2 === 0 ? 'h' : 'v'
        if (canPlaceWall(state, r, c, dir)) {
          out.push({ kind: 'wall', r, c, dir })
          added++
        }
      }
    }
    return out
  },

  view(state, side) {
    const showSteps = !state.winners && side === state.next
    return {
      pos: state.pos,
      wallsLeft: state.wallsLeft,
      walls: state.walls,
      legalSteps: showSteps ? legalSteps(state, side as Side) : [],
    }
  },

  result: (state) => (state.winners ? { winners: state.winners } : null),

  scores: (state) => state.wallsLeft,

  say: (state, side) =>
    side === 0 || side === 1 ? { text: 'Walls left: {n}', vars: { n: state.wallsLeft[side] } } : null,

  timeout(state, side, ctx) {
    const s = side as Side
    const steps = legalSteps(state, s)
    const pick = steps[Math.floor(ctx.random() * steps.length)]
    return applyStep(state, s, pick.r, pick.c)
  },

  leave(state, side) {
    state.winners = [side === 0 ? 1 : 0]
    return state
  },
})
