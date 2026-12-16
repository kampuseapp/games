import { defineRules, refuse, type Ctx } from '@kampuse/games-kit/rules'

const EMOJIS = ['🍎', '🦊', '🚀', '⭐', '🎵', '💎', '🌵', '🐙'] as const
const BOARD_SIZE = 16

export type State = {
  players: number
  cards: string[]
  matched: boolean[]
  scores: number[]
  active: boolean[]
  turn: number
  first: number | null
  lastPair: [number, number] | null
  winners: number[] | null
}

export type Move = { card: number }

export type View = {
  visible: (string | null)[]
  matched: boolean[]
  scores: number[]
  active: boolean[]
  first: number | null
  lastPair: [number, number] | null
  winners: number[] | null
}

function shuffle(items: string[], ctx: Ctx): string[] {
  const arr = [...items]
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(ctx.random() * (i + 1))
    const tmp = arr[i]
    arr[i] = arr[j]
    arr[j] = tmp
  }
  return arr
}

function nextActive(state: State, from: number): number {
  for (let offset = 1; offset <= state.players; offset++) {
    const candidate = (from + offset) % state.players
    if (state.active[candidate]) return candidate
  }
  return from
}

function legalCards(state: State): number[] {
  const legal: number[] = []
  for (let i = 0; i < BOARD_SIZE; i++) {
    if (!state.matched[i] && i !== state.first) legal.push(i)
  }
  return legal
}

function flipCard(state: State, side: number, card: number): State {
  if (state.first === null) {
    state.lastPair = null
    state.first = card
    return state
  }

  const first = state.first
  state.first = null

  if (state.cards[first] === state.cards[card]) {
    state.matched[first] = true
    state.matched[card] = true
    state.scores[side] += 1
    state.lastPair = null

    if (state.matched.every(Boolean)) {
      let best = -1
      let top: number[] = []
      for (let i = 0; i < state.players; i++) {
        if (!state.active[i]) continue
        if (state.scores[i] > best) {
          best = state.scores[i]
          top = [i]
        } else if (state.scores[i] === best) {
          top.push(i)
        }
      }
      state.winners = top.length === 1 ? top : []
    }
    // Matching a pair awards an extra turn to the same player.
    return state
  }

  state.lastPair = [first, card]
  state.turn = nextActive(state, side)
  return state
}

export default defineRules<State, Move, View>({
  setup(ctx) {
    return {
      players: ctx.players,
      cards: shuffle([...EMOJIS, ...EMOJIS], ctx),
      matched: Array<boolean>(BOARD_SIZE).fill(false),
      scores: Array<number>(ctx.players).fill(0),
      active: Array<boolean>(ctx.players).fill(true),
      turn: Math.floor(ctx.random() * ctx.players),
      first: null,
      lastPair: null,
      winners: null,
    }
  },

  turn: (state) => (state.winners ? [] : [state.turn]),

  move(state, side, move) {
    const card = typeof move === 'object' && move !== null ? move.card : undefined
    if (typeof card !== 'number' || !Number.isInteger(card) || card < 0 || card >= BOARD_SIZE) {
      return refuse('Pick a card.')
    }
    if (state.matched[card]) return refuse('That card is already matched.')
    if (state.first === card) return refuse('Pick a different card.')
    return flipCard(state, side, card)
  },

  moves(state, side) {
    if (state.winners || side !== state.turn) return []
    return legalCards(state).map((card) => ({ card }))
  },

  view(state) {
    const visible = state.cards.map((emoji, i) => {
      if (state.matched[i] || i === state.first) return emoji
      if (state.lastPair && (state.lastPair[0] === i || state.lastPair[1] === i)) return emoji
      return null
    })
    return {
      visible,
      matched: [...state.matched],
      scores: [...state.scores],
      active: [...state.active],
      first: state.first,
      lastPair: state.lastPair ? [state.lastPair[0], state.lastPair[1]] : null,
      winners: state.winners ? [...state.winners] : null,
    }
  },

  result: (state) => (state.winners ? { winners: state.winners } : null),

  timeout(state, side, ctx) {
    if (state.winners || side !== state.turn) return state
    const legal = legalCards(state)
    if (legal.length === 0) return state
    const chosen = legal[Math.floor(ctx.random() * legal.length)]
    return flipCard(state, side, chosen)
  },

  leave(state, side) {
    if (state.winners || !state.active[side]) return state
    state.active[side] = false
    const remaining: number[] = []
    for (let i = 0; i < state.players; i++) {
      if (state.active[i]) remaining.push(i)
    }
    if (remaining.length <= 1) {
      state.first = null
      state.winners = remaining
      return state
    }
    if (state.turn === side) {
      state.first = null
      state.turn = nextActive(state, side)
    }
    return state
  },
})
