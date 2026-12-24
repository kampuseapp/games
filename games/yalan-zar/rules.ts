import { defineRules, refuse, type Ctx } from '@kampuse/games-kit/rules'

export type Bid = {
  qty: number
  face: number
  by: number
}

export type LastRound = {
  round: number
  bid: Bid
  challenger: number
  actual: number
  loser: number
  eliminated: boolean
  dice: number[][]
}

export type State = {
  players: number
  diceCounts: number[]
  dice: number[][]
  eliminated: boolean[]
  turn: number
  round: number
  bid: Bid | null
  lastRound: LastRound | null
  winners: number[] | null
}

export type Move =
  | { kind: 'bid'; qty: number; face: number }
  | { kind: 'liar' }

export type View = {
  diceCounts: number[]
  eliminated: boolean[]
  totalDice: number
  myDice: number[]
  bid: Bid | null
  round: number
  lastRound: LastRound | null
  winners: number[] | null
}

function rollDie(ctx: Ctx): number {
  return Math.floor(ctx.random() * 6) + 1
}

function dealDice(state: State, ctx: Ctx): void {
  for (let i = 0; i < state.players; i++) {
    if (state.eliminated[i]) {
      state.dice[i] = []
      continue
    }
    const hand: number[] = []
    for (let d = 0; d < state.diceCounts[i]; d++) hand.push(rollDie(ctx))
    hand.sort((a, b) => a - b)
    state.dice[i] = hand
  }
}

function totalDice(state: State): number {
  let sum = 0
  for (let i = 0; i < state.players; i++) {
    if (!state.eliminated[i]) sum += state.diceCounts[i]
  }
  return sum
}

function activeSides(state: State): number[] {
  const active: number[] = []
  for (let i = 0; i < state.players; i++) {
    if (!state.eliminated[i]) active.push(i)
  }
  return active
}

function nextActive(state: State, from: number): number {
  for (let offset = 1; offset <= state.players; offset++) {
    const candidate = (from + offset) % state.players
    if (!state.eliminated[candidate]) return candidate
  }
  return from
}

function countMatching(state: State, face: number): number {
  let count = 0
  for (let i = 0; i < state.players; i++) {
    if (state.eliminated[i]) continue
    for (const d of state.dice[i]) {
      if (face === 1 ? d === 1 : d === face || d === 1) count++
    }
  }
  return count
}

function applyBid(state: State, side: number, qty: number, face: number): State {
  state.bid = { qty, face, by: side }
  state.lastRound = null
  state.turn = nextActive(state, side)
  return state
}

function resolveLiar(state: State, challenger: number, ctx: Ctx): State {
  const bid = state.bid!
  const actual = countMatching(state, bid.face)
  const loser = actual >= bid.qty ? challenger : bid.by
  const revealedDice = state.dice.map((hand) => [...hand])

  state.diceCounts[loser] = Math.max(0, state.diceCounts[loser] - 1)
  const isEliminated = state.diceCounts[loser] === 0
  if (isEliminated) {
    state.eliminated[loser] = true
    state.dice[loser] = []
  }

  state.lastRound = {
    round: state.round,
    bid: { ...bid },
    challenger,
    actual,
    loser,
    eliminated: isEliminated,
    dice: revealedDice,
  }

  const active = activeSides(state)
  if (active.length <= 1) {
    state.winners = active
    state.bid = null
    return state
  }

  state.round += 1
  state.bid = null
  dealDice(state, ctx)
  state.turn = state.eliminated[loser] ? nextActive(state, loser) : loser
  return state
}

export default defineRules<State, Move, View>({
  setup(ctx) {
    const diceCounts = Array<number>(ctx.players).fill(5)
    const dice = Array.from({ length: ctx.players }, () => [] as number[])
    const eliminated = Array<boolean>(ctx.players).fill(false)
    const state: State = {
      players: ctx.players,
      diceCounts,
      dice,
      eliminated,
      turn: Math.floor(ctx.random() * ctx.players),
      round: 1,
      bid: null,
      lastRound: null,
      winners: null,
    }
    dealDice(state, ctx)
    return state
  },

  turn: (state) => (state.winners ? [] : [state.turn]),

  move(state, side, move, ctx) {
    if (!move || typeof move !== 'object') return refuse('Invalid move.')
    if (move.kind === 'liar') {
      if (!state.bid) return refuse('No bid to challenge.')
      return resolveLiar(state, side, ctx)
    }
    if (move.kind === 'bid') {
      const { qty, face } = move
      if (typeof qty !== 'number' || !Number.isInteger(qty) || typeof face !== 'number' || !Number.isInteger(face) || face < 1 || face > 6) {
        return refuse('Invalid bid.')
      }
      const total = totalDice(state)
      if (qty < 1 || qty > total) return refuse('Invalid quantity.')
      if (state.bid) {
        const higher = qty > state.bid.qty || (qty === state.bid.qty && face > state.bid.face)
        if (!higher) return refuse('Bid must be higher.')
      }
      return applyBid(state, side, qty, face)
    }
    return refuse('Invalid move.')
  },

  moves(state, side) {
    if (state.winners || state.turn !== side) return []
    const total = totalDice(state)
    const list: Move[] = []
    if (!state.bid) {
      const maxOpen = Math.min(3, total)
      for (let qty = 1; qty <= maxOpen; qty++) {
        for (let face = 1; face <= 6; face++) list.push({ kind: 'bid', qty, face })
      }
      return list
    }
    list.push({ kind: 'liar' })
    if (state.bid.qty <= total) {
      for (let face = state.bid.face + 1; face <= 6; face++) {
        list.push({ kind: 'bid', qty: state.bid.qty, face })
      }
    }
    for (let qty = state.bid.qty + 1; qty <= Math.min(total, state.bid.qty + 2); qty++) {
      for (let face = 1; face <= 6; face++) list.push({ kind: 'bid', qty, face })
    }
    return list
  },

  view: (state, side) => ({
    diceCounts: [...state.diceCounts],
    eliminated: [...state.eliminated],
    totalDice: totalDice(state),
    myDice: side !== null && side >= 0 && side < state.players && !state.eliminated[side] ? [...state.dice[side]] : [],
    bid: state.bid ? { ...state.bid } : null,
    round: state.round,
    lastRound: state.lastRound,
    winners: state.winners ? [...state.winners] : null,
  }),

  result: (state) => (state.winners ? { winners: state.winners } : null),

  timeout(state, side, ctx) {
    if (state.winners || state.turn !== side) return state
    if (state.bid) return resolveLiar(state, side, ctx)
    return applyBid(state, side, 1, 2)
  },

  leave(state, side) {
    if (state.winners || state.eliminated[side]) return state
    state.eliminated[side] = true
    state.diceCounts[side] = 0
    state.dice[side] = []
    const active = activeSides(state)
    if (active.length <= 1) {
      state.winners = active
      state.bid = null
      return state
    }
    if (state.bid && (state.bid.by === side || state.bid.qty > totalDice(state))) {
      state.bid = null
    }
    if (state.turn === side) state.turn = nextActive(state, side)
    return state
  },
})
