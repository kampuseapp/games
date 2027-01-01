// Renk Fethi's rules: 8x8 Filler / Color Territory Conquest for 2 to 4 players.
import { defineRules, refuse } from '@kampuse/games-kit/rules'

export const SIZE = 8
export const CELLS = SIZE * SIZE
export const COLORS = 6
export const MAX_TURNS = 80

/** Starting corner index (r * 8 + c) for each side: (7,0), (0,7), (0,0), (7,7). */
const CORNERS = [7 * SIZE + 0, 0 * SIZE + 7, 0 * SIZE + 0, 7 * SIZE + 7] as const

export type State = {
  /** Color 0..5 of each cell. */
  board: number[]
  /** -1 if unowned, else owning side 0..3. */
  owner: number[]
  /** Current color 0..5 of each side, or -1 if inactive. */
  playerColor: number[]
  /** Whether each side is still active at the table. */
  active: boolean[]
  /** Side whose turn it is. */
  next: number
  /** Number of turns played so far. */
  turnCount: number
  /** Winning sides ([] for draw), or null while ongoing. */
  winners: number[] | null
}

export type Move = { color: number }

export type View = {
  board: number[]
  owner: number[]
  playerColor: number[]
  active: boolean[]
  turnCount: number
  winners: number[] | null
}

function isColorUsedByActive(state: State, color: number): boolean {
  for (let s = 0; s < state.active.length; s++) {
    if (state.active[s] && state.playerColor[s] === color) return true
  }
  return false
}

function legalColors(state: State): number[] {
  const out: number[] = []
  for (let c = 0; c < COLORS; c++) {
    if (!isColorUsedByActive(state, c)) out.push(c)
  }
  return out
}

function nextActiveSide(state: State, from: number): number {
  const n = state.active.length
  for (let step = 1; step <= n; step++) {
    const s = (from + step) % n
    if (state.active[s]) return s
  }
  return from
}

function countOwned(state: State): number[] {
  const counts = new Array<number>(state.active.length).fill(0)
  for (let i = 0; i < CELLS; i++) {
    const o = state.owner[i]
    if (o >= 0) counts[o]++
  }
  return counts
}

function computeWinners(state: State): number[] {
  const counts = countOwned(state)
  let max = -1
  let top: number[] = []
  for (let s = 0; s < state.active.length; s++) {
    if (!state.active[s]) continue
    if (counts[s] > max) {
      max = counts[s]
      top = [s]
    } else if (counts[s] === max) {
      top.push(s)
    }
  }
  return top.length === 1 ? [top[0]] : []
}

function applyColorMove(state: State, side: number, color: number): State {
  state.playerColor[side] = color
  const queue: number[] = []

  for (let i = 0; i < CELLS; i++) {
    if (state.owner[i] === side) {
      state.board[i] = color
      queue.push(i)
    }
  }

  let head = 0
  while (head < queue.length) {
    const idx = queue[head++]
    const r = Math.floor(idx / SIZE)
    const c = idx % SIZE
    if (r > 0) {
      const n = idx - SIZE
      if (state.owner[n] === -1 && state.board[n] === color) {
        state.owner[n] = side
        queue.push(n)
      }
    }
    if (r < SIZE - 1) {
      const n = idx + SIZE
      if (state.owner[n] === -1 && state.board[n] === color) {
        state.owner[n] = side
        queue.push(n)
      }
    }
    if (c > 0) {
      const n = idx - 1
      if (state.owner[n] === -1 && state.board[n] === color) {
        state.owner[n] = side
        queue.push(n)
      }
    }
    if (c < SIZE - 1) {
      const n = idx + 1
      if (state.owner[n] === -1 && state.board[n] === color) {
        state.owner[n] = side
        queue.push(n)
      }
    }
  }

  state.turnCount += 1
  if (state.owner.every((o) => o >= 0) || state.turnCount >= MAX_TURNS) {
    state.winners = computeWinners(state)
  } else {
    state.next = nextActiveSide(state, side)
  }
  return state
}

export default defineRules<State, Move, View>({
  setup(ctx) {
    const board = Array.from({ length: CELLS }, () => Math.floor(ctx.random() * COLORS))
    const owner = Array<number>(CELLS).fill(-1)
    const active = Array<boolean>(ctx.players).fill(true)
    const playerColor = Array<number>(ctx.players).fill(0)

    // Shuffle 0..5 so every starting corner gets a distinct color.
    const palette = [0, 1, 2, 3, 4, 5]
    for (let i = palette.length - 1; i > 0; i--) {
      const j = Math.floor(ctx.random() * (i + 1))
      const tmp = palette[i]
      palette[i] = palette[j]
      palette[j] = tmp
    }

    for (let s = 0; s < ctx.players; s++) {
      const corner = CORNERS[s]
      const color = palette[s]
      board[corner] = color
      owner[corner] = s
      playerColor[s] = color
    }

    return { board, owner, playerColor, active, next: 0, turnCount: 0, winners: null }
  },

  turn: (state) => (state.winners !== null ? [] : [state.next]),

  move(state, side, move) {
    const color = typeof move === 'object' && move !== null ? move.color : undefined
    if (typeof color !== 'number' || !Number.isInteger(color) || color < 0 || color >= COLORS) {
      return refuse('Pick a color.')
    }
    if (isColorUsedByActive(state, color)) {
      return refuse('That color is already taken.')
    }
    return applyColorMove(state, side, color)
  },

  moves(state, side) {
    if (state.winners !== null || !state.active[side] || state.next !== side) return []
    return legalColors(state).map((color) => ({ color }))
  },

  view: (state) => ({
    board: state.board,
    owner: state.owner,
    playerColor: state.playerColor,
    active: state.active,
    turnCount: state.turnCount,
    winners: state.winners,
  }),

  scores: (state) => countOwned(state),

  good(state, side) {
    if (state.winners !== null) return state.winners.includes(side) ? 10_000 : state.winners.length ? -10_000 : 0
    return countOwned(state)[side]
  },

  result: (state) => (state.winners !== null ? { winners: state.winners } : null),

  timeout(state, side, ctx) {
    const legal = legalColors(state)
    const color = legal[Math.floor(ctx.random() * legal.length)]
    return applyColorMove(state, side, color)
  },

  leave(state, side) {
    if (!state.active[side] || state.winners !== null) return state
    state.active[side] = false
    state.playerColor[side] = -1

    const alive: number[] = []
    for (let s = 0; s < state.active.length; s++) {
      if (state.active[s]) alive.push(s)
    }

    if (alive.length === 1) {
      state.winners = [alive[0]]
    } else if (alive.length === 0) {
      state.winners = []
    } else if (state.next === side) {
      state.next = nextActiveSide(state, side)
    }
    return state
  },
})
