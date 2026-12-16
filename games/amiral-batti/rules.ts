import { defineRules, refuse } from '@kampuse/games-kit/rules'

export const GRID_SIZE = 7
export const CELL_COUNT = GRID_SIZE * GRID_SIZE
export const SHIP_SIZES = [4, 3, 3, 2, 2] as const
export const TOTAL_SHIP_CELLS = SHIP_SIZES.reduce((sum, s) => sum + s, 0)

export type Side = 0 | 1
export type ShotMark = 'hit' | 'miss' | 'sunk' | null

export type State = {
  /** Each player's ships, as arrays of cell indices (0..48). */
  ships: [number[][], number[][]]
  /** Cells each player has shot on the opponent's board. */
  shots: [boolean[], boolean[]]
  /** Whose turn it is. */
  next: Side
  /** Most recent shot, for UI feedback. */
  lastShot: { by: Side; cell: number; result: 'hit' | 'miss' | 'sunk' } | null
  /** Winning side(s) once the game is over, or null while playing. */
  winners: number[] | null
}

export type Move = { cell: number }

export type View = {
  myShips: number[]
  myShots: ShotMark[]
  incomingShots: ShotMark[]
  myRemaining: number
  oppRemaining: number
  next: Side
  lastShot: { by: Side; cell: number; result: 'hit' | 'miss' | 'sunk' } | null
}

function placeShips(random: () => number): number[][] {
  const occupied = new Set<number>()
  const fleet: number[][] = []

  for (const size of SHIP_SIZES) {
    const candidates: number[][] = []
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        // Horizontal
        if (c + size <= GRID_SIZE) {
          const cells: number[] = []
          let ok = true
          for (let k = 0; k < size; k++) {
            const idx = r * GRID_SIZE + (c + k)
            if (occupied.has(idx)) {
              ok = false
              break
            }
            cells.push(idx)
          }
          if (ok) candidates.push(cells)
        }
        // Vertical
        if (r + size <= GRID_SIZE) {
          const cells: number[] = []
          let ok = true
          for (let k = 0; k < size; k++) {
            const idx = (r + k) * GRID_SIZE + c
            if (occupied.has(idx)) {
              ok = false
              break
            }
            cells.push(idx)
          }
          if (ok) candidates.push(cells)
        }
      }
    }
    const chosen = candidates[Math.floor(random() * candidates.length)]
    for (const idx of chosen) occupied.add(idx)
    fleet.push(chosen)
  }

  return fleet
}

function buildShotMarks(targetShips: number[][], shotsByAttacker: boolean[]): ShotMark[] {
  const marks: ShotMark[] = Array(CELL_COUNT).fill(null)
  const shipCellSet = new Set<number>()
  for (const ship of targetShips) {
    for (const c of ship) shipCellSet.add(c)
  }

  for (let i = 0; i < CELL_COUNT; i++) {
    if (!shotsByAttacker[i]) continue
    marks[i] = shipCellSet.has(i) ? 'hit' : 'miss'
  }

  for (const ship of targetShips) {
    if (ship.every((c) => shotsByAttacker[c])) {
      for (const c of ship) marks[c] = 'sunk'
    }
  }

  return marks
}

function countRemaining(ships: number[][], incomingShots: boolean[]): number {
  let remaining = 0
  for (const ship of ships) {
    for (const c of ship) {
      if (!incomingShots[c]) remaining++
    }
  }
  return remaining
}

function fire(state: State, side: Side, cell: number): State {
  const opp: Side = side === 0 ? 1 : 0
  state.shots[side][cell] = true

  const hitShip = state.ships[opp].find((ship) => ship.includes(cell))
  if (hitShip) {
    const sunk = hitShip.every((c) => state.shots[side][c])
    state.lastShot = { by: side, cell, result: sunk ? 'sunk' : 'hit' }
    if (countRemaining(state.ships[opp], state.shots[side]) === 0) {
      state.winners = [side]
    } else {
      state.next = side
    }
  } else {
    state.lastShot = { by: side, cell, result: 'miss' }
    state.next = opp
  }

  return state
}

export default defineRules<State, Move, View>({
  setup: (ctx) => ({
    ships: [placeShips(ctx.random), placeShips(ctx.random)],
    shots: [Array<boolean>(CELL_COUNT).fill(false), Array<boolean>(CELL_COUNT).fill(false)],
    next: ctx.random() < 0.5 ? 0 : 1,
    lastShot: null,
    winners: null,
  }),

  turn: (state) => (state.winners ? [] : [state.next]),

  move(state, side, move) {
    if (state.winners) return refuse('The game is over.')
    const cell = typeof move === 'object' && move !== null ? move.cell : undefined
    if (typeof cell !== 'number' || !Number.isInteger(cell) || cell < 0 || cell >= CELL_COUNT) {
      return refuse('Pick a cell.')
    }
    const s = side as Side
    if (state.shots[s][cell]) return refuse('Already shot there.')
    return fire(state, s, cell)
  },

  moves(state, side) {
    if (state.winners || state.next !== side) return []
    const s = side as Side
    const list: Move[] = []
    for (let i = 0; i < CELL_COUNT; i++) {
      if (!state.shots[s][i]) list.push({ cell: i })
    }
    return list
  },

  view(state, side) {
    const perspective: Side = side === 1 ? 1 : 0
    const opp: Side = perspective === 0 ? 1 : 0
    const isPlayer = side === 0 || side === 1

    return {
      myShips: isPlayer ? state.ships[perspective].flat() : [],
      myShots: buildShotMarks(state.ships[opp], state.shots[perspective]),
      incomingShots: buildShotMarks(state.ships[perspective], state.shots[opp]),
      myRemaining: countRemaining(state.ships[perspective], state.shots[opp]),
      oppRemaining: countRemaining(state.ships[opp], state.shots[perspective]),
      next: state.next,
      lastShot: state.lastShot,
    }
  },

  result: (state) => (state.winners ? { winners: state.winners } : null),

  timeout(state, side, ctx) {
    if (state.winners) return state
    const s = side as Side
    const free: number[] = []
    for (let i = 0; i < CELL_COUNT; i++) {
      if (!state.shots[s][i]) free.push(i)
    }
    if (free.length === 0) return state
    const pick = free[Math.floor(ctx.random() * free.length)]
    return fire(state, s, pick)
  },

  leave(state, side) {
    if (state.winners) return state
    state.winners = [side === 0 ? 1 : 0]
    return state
  },
})
