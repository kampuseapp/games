// Mangala's rules: Kampuse runs these to judge every move, so a changed screen cannot cheat.
import { defineRules, refuse } from '@kampuse/games-kit/rules'

export type LastMove = {
  side: 0 | 1
  pit: number
  last: number
  extraTurn: boolean
  captured: number
}

export type State = {
  /** 14 pits: 0..5 side 0, 6 side 0 treasury, 7..12 side 1, 13 side 1 treasury. */
  pits: number[]
  /** Whose move it is. */
  next: 0 | 1
  /** Details of the most recent move for UI highlighting. */
  lastMove: LastMove | null
  /** Who won ([] for a 24-24 draw), once the game is over. */
  winners: number[] | null
}

/** What a screen sends: the pit index to sow from (0..5 for side 0, 7..12 for side 1). */
export type Move = { pit: number }

/** What everyone sees: all 14 pits are public information. */
export type View = {
  pits: number[]
  lastMove: LastMove | null
}

function ownTreasury(side: 0 | 1): number {
  return side === 0 ? 6 : 13
}

function oppTreasury(side: 0 | 1): number {
  return side === 0 ? 13 : 6
}

function isOwnPit(side: 0 | 1, pit: number): boolean {
  return side === 0 ? pit >= 0 && pit <= 5 : pit >= 7 && pit <= 12
}

function isOppPit(side: 0 | 1, pit: number): boolean {
  return side === 0 ? pit >= 7 && pit <= 12 : pit >= 0 && pit <= 5
}

function sidePitsEmpty(pits: number[], side: 0 | 1): boolean {
  const start = side === 0 ? 0 : 7
  for (let i = 0; i < 6; i++) {
    if (pits[start + i] > 0) return false
  }
  return true
}

function collectSidePits(pits: number[], fromSide: 0 | 1, toTreasury: number): void {
  const start = fromSide === 0 ? 0 : 7
  for (let i = 0; i < 6; i++) {
    pits[toTreasury] += pits[start + i]
    pits[start + i] = 0
  }
}

function applySow(state: State, side: 0 | 1, pit: number): State {
  const pits = state.pits
  const ownT = ownTreasury(side)
  const oppT = oppTreasury(side)
  const stones = pits[pit]

  let last: number
  if (stones === 1) {
    pits[pit] = 0
    last = (pit + 1) % 14
    pits[last] += 1
  } else {
    pits[pit] = 1
    let rem = stones - 1
    let idx = pit
    while (rem > 0) {
      idx = (idx + 1) % 14
      if (idx === oppT) continue
      pits[idx] += 1
      rem -= 1
    }
    last = idx
  }

  let extraTurn = false
  let captured = 0

  if (last === ownT) {
    extraTurn = true
  } else if (isOppPit(side, last) && pits[last] % 2 === 0) {
    captured = pits[last]
    pits[ownT] += captured
    pits[last] = 0
  } else if (isOwnPit(side, last) && pits[last] === 1) {
    const opp = 12 - last
    if (pits[opp] > 0) {
      captured = pits[last] + pits[opp]
      pits[ownT] += captured
      pits[last] = 0
      pits[opp] = 0
    }
  }

  state.lastMove = { side, pit, last, extraTurn, captured }

  const s0Empty = sidePitsEmpty(pits, 0)
  const s1Empty = sidePitsEmpty(pits, 1)

  if (s0Empty || s1Empty) {
    // Classic Turkish Mangala: the player who empties their side first collects all remaining opponent stones.
    if (s0Empty) collectSidePits(pits, 1, 6)
    else collectSidePits(pits, 0, 13)

    if (pits[6] > pits[13]) state.winners = [0]
    else if (pits[13] > pits[6]) state.winners = [1]
    else state.winners = []
  } else {
    state.next = extraTurn ? side : side === 0 ? 1 : 0
  }

  return state
}

function legalPits(state: State, side: 0 | 1): number[] {
  const start = side === 0 ? 0 : 7
  const result: number[] = []
  for (let i = 0; i < 6; i++) {
    const idx = start + i
    if (state.pits[idx] > 0) result.push(idx)
  }
  return result
}

export default defineRules<State, Move, View>({
  setup: (ctx) => ({
    pits: [4, 4, 4, 4, 4, 4, 0, 4, 4, 4, 4, 4, 4, 0],
    next: ctx.random() < 0.5 ? 0 : 1,
    lastMove: null,
    winners: null,
  }),

  turn: (state) => (state.winners ? [] : [state.next]),

  move(state, side, move) {
    const pit = typeof move === 'object' && move !== null ? move.pit : undefined
    if (typeof pit !== 'number' || !Number.isInteger(pit) || pit < 0 || pit > 13) {
      return refuse('Pick a pit.')
    }
    const s = side as 0 | 1
    if (!isOwnPit(s, pit)) return refuse('Pick your own pit.')
    if (state.pits[pit] === 0) return refuse('That pit is empty.')
    return applySow(state, s, pit)
  },

  moves(state, side) {
    if (state.winners || state.next !== side) return []
    return legalPits(state, side as 0 | 1).map((pit) => ({ pit }))
  },

  view: (state) => ({ pits: state.pits, lastMove: state.lastMove }),

  result: (state) => (state.winners ? { winners: state.winners } : null),

  timeout(state, side, ctx) {
    const legal = legalPits(state, side as 0 | 1)
    const pit = legal[Math.floor(ctx.random() * legal.length)]
    return applySow(state, side as 0 | 1, pit)
  },

  leave(state, side) {
    state.winners = [side === 0 ? 1 : 0]
    return state
  },
})
