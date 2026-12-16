import { defineRules, refuse } from '@kampuse/games-kit/rules'

const SIZE = 7
const TOTAL_CELLS = SIZE * SIZE // 49
const MINE_COUNT = 9
const SAFE_COUNT = TOTAL_CELLS - MINE_COUNT // 40
const INITIAL_LIVES = 3

export type State = {
  mines: boolean[]
  revealed: boolean[]
  adjacent: number[]
  lives: [number, number]
  scores: [number, number]
  next: 0 | 1
  lastCell: number | null
  winners: number[] | null
}

export type Move = { cell: number }

export type CellView = null | 'mine' | number

export type View = {
  cells: CellView[]
  lives: [number, number]
  scores: [number, number]
  minesRemaining: number
  lastCell: number | null
}

function neighbors(cell: number): number[] {
  const row = Math.floor(cell / SIZE)
  const col = cell % SIZE
  const result: number[] = []
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue
      const nr = row + dr
      const nc = col + dc
      if (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE) {
        result.push(nr * SIZE + nc)
      }
    }
  }
  return result
}

function revealCell(state: State, side: 0 | 1, cell: number): State {
  state.lastCell = cell

  if (state.mines[cell]) {
    state.revealed[cell] = true
    state.lives[side] -= 1
    if (state.lives[side] <= 0) {
      state.winners = [side === 0 ? 1 : 0]
    } else {
      state.next = side === 0 ? 1 : 0
    }
    return state
  }

  // Flood-fill reveal (BFS) for connected 0-adjacent safe cells.
  const queue: number[] = [cell]
  state.revealed[cell] = true
  let newlyRevealed = 1

  while (queue.length > 0) {
    const cur = queue.shift()!
    if (state.adjacent[cur] !== 0) continue
    for (const n of neighbors(cur)) {
      if (!state.revealed[n] && !state.mines[n]) {
        state.revealed[n] = true
        newlyRevealed += 1
        if (state.adjacent[n] === 0) {
          queue.push(n)
        }
      }
    }
  }

  state.scores[side] += newlyRevealed

  if (state.scores[0] + state.scores[1] >= SAFE_COUNT) {
    if (state.scores[0] > state.scores[1]) state.winners = [0]
    else if (state.scores[1] > state.scores[0]) state.winners = [1]
    else state.winners = []
  } else {
    state.next = side === 0 ? 1 : 0
  }

  return state
}

export default defineRules<State, Move, View>({
  setup: (ctx) => {
    const indices = Array.from({ length: TOTAL_CELLS }, (_, i) => i)
    for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(ctx.random() * (i + 1))
      const tmp = indices[i]
      indices[i] = indices[j]
      indices[j] = tmp
    }

    const mines = Array<boolean>(TOTAL_CELLS).fill(false)
    for (let i = 0; i < MINE_COUNT; i++) {
      mines[indices[i]] = true
    }

    const adjacent = Array<number>(TOTAL_CELLS).fill(0)
    for (let i = 0; i < TOTAL_CELLS; i++) {
      if (mines[i]) continue
      let count = 0
      for (const n of neighbors(i)) {
        if (mines[n]) count++
      }
      adjacent[i] = count
    }

    return {
      mines,
      revealed: Array<boolean>(TOTAL_CELLS).fill(false),
      adjacent,
      lives: [INITIAL_LIVES, INITIAL_LIVES],
      scores: [0, 0],
      next: ctx.random() < 0.5 ? 0 : 1,
      lastCell: null,
      winners: null,
    }
  },

  turn: (state) => (state.winners ? [] : [state.next]),

  move(state, side, move) {
    const cell = typeof move === 'object' && move !== null ? (move as Move).cell : undefined
    if (typeof cell !== 'number' || !Number.isInteger(cell) || cell < 0 || cell >= TOTAL_CELLS) {
      return refuse('Pick a cell.')
    }
    if (state.revealed[cell]) {
      return refuse('That cell is already revealed.')
    }
    return revealCell(state, side as 0 | 1, cell)
  },

  moves: (state) =>
    state.winners ? [] : state.revealed.flatMap((r, i) => (r ? [] : [{ cell: i }])),

  view: (state) => {
    let revealedMines = 0
    const cells: CellView[] = state.revealed.map((r, i) => {
      if (!r) return null
      if (state.mines[i]) {
        revealedMines++
        return 'mine'
      }
      return state.adjacent[i]
    })
    return {
      cells,
      lives: [state.lives[0], state.lives[1]],
      scores: [state.scores[0], state.scores[1]],
      minesRemaining: MINE_COUNT - revealedMines,
      lastCell: state.lastCell,
    }
  },

  result: (state) => (state.winners ? { winners: state.winners } : null),

  timeout(state, side, ctx) {
    const unrevealed = state.revealed.flatMap((r, i) => (r ? [] : [i]))
    const cell = unrevealed[Math.floor(ctx.random() * unrevealed.length)]
    return revealCell(state, side as 0 | 1, cell)
  },

  leave(state, side) {
    state.winners = [side === 0 ? 1 : 0]
    return state
  },
})
