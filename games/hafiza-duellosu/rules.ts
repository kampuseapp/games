// Memory: ten pairs, face down. A pair found is kept and gives another turn.
import { defineRules, refuse } from '@kampuse/games-kit/rules'

export const PICTURES = ['🐝', '☕', '🐈', '⛴️', '🎓', '📚', '🌷', '🧿', '🍉', '🎸']
export const CARDS = PICTURES.length * 2

export type State = {
  /** The picture on each card (an index into PICTURES). Only what has been turned over is ever shown to anyone. */
  cards: number[]
  owner: (number | null)[]
  next: number
  here: boolean[]
  /** The first card of this turn, and the last two that did not match. */
  first: number | null
  missed: [number, number] | null
  /** Cards that have been seen and are face down again, the latest last: what a good memory knows, and robots play from. */
  seen: number[]
  again: boolean
  late: number | null
  winners: number[] | null
}
export type Move = { card: number }
export type View = { cards: (number | null)[]; owner: (number | null)[]; first: number | null; missed: [number, number] | null }

const pairs = (state: State, side: number) => state.owner.filter((o) => o === side).length / 2
const sides = (state: State) => state.here.flatMap((here, side) => (here ? [side] : []))
const closed = (state: State) => state.owner.flatMap((o, i) => (o === null && i !== state.first ? [i] : []))

function after(state: State, side: number): number {
  const n = state.here.length
  for (let i = 1; i <= n; i++) if (state.here[(side + i) % n]) return (side + i) % n
  return side
}
/** Most pairs wins, and two level at the top win together; all level is a draw. */
function best(state: State): number[] {
  const playing = sides(state)
  const most = Math.max(...playing.map((s) => pairs(state, s)))
  const top = playing.filter((s) => pairs(state, s) === most)
  return top.length === playing.length && playing.length > 1 ? [] : top
}

function turn(state: State, side: number, card: number): State {
  state.late = null
  state.again = false
  state.missed = null
  state.seen = state.seen.filter((i) => i !== card)
  if (state.first === null) {
    state.first = card
    return state
  }
  const first = state.first
  state.first = null
  if (state.cards[first] === state.cards[card]) {
    state.owner[first] = state.owner[card] = side
    state.again = true
    if (!closed(state).length) state.winners = best(state)
  } else {
    state.missed = [first, card]
    state.seen.push(first, card)
    state.next = after(state, side)
  }
  return state
}

export default defineRules<State, Move, View>({
  setup(ctx) {
    const cards = Array.from({ length: CARDS }, (_, i) => i >> 1)
    for (let i = CARDS - 1; i > 0; i--) {
      const j = Math.floor(ctx.random() * (i + 1))
      ;[cards[i], cards[j]] = [cards[j], cards[i]]
    }
    return { cards, owner: Array<number | null>(CARDS).fill(null), next: Math.floor(ctx.random() * ctx.players), here: Array<boolean>(ctx.players).fill(true), first: null, missed: null, seen: [], again: false, late: null, winners: null }
  },
  turn: (state) => (state.winners ? [] : [state.next]),
  move(state, side, move) {
    const card = move?.card
    if (!Number.isInteger(card) || card < 0 || card >= CARDS) return refuse('Pick a card.')
    if (state.owner[card] !== null) return refuse('That pair is taken.')
    if (state.first === card) return refuse('Pick another card.')
    return turn(state, side, card)
  },
  moves: (state) => closed(state).map((card) => ({ card })),
  view: ({ cards, owner, first, missed }) => ({ cards: cards.map((c, i) => (owner[i] !== null || i === first || missed?.includes(i) ? c : null)), owner, first, missed }),
  result: (state) => (state.winners ? { winners: state.winners } : null),
  scores: (state) => state.here.map((_, side) => pairs(state, side)),
  // A robot knows only the cards everybody has seen, and forgets the older ones: the weaker it is, the sooner.
  bot(state, _side, level, ctx) {
    const known = state.seen.slice(-{ low: 2, mid: 6, high: 14 }[level])
    const pick = (list: number[]) => ({ card: list[Math.floor(ctx.random() * list.length)] })
    if (state.first !== null) {
      const twin = known.find((i) => state.cards[i] === state.cards[state.first!])
      if (twin !== undefined) return { card: twin }
    } else {
      const pair = known.find((i) => known.some((j) => j !== i && state.cards[j] === state.cards[i]))
      if (pair !== undefined) return { card: pair }
    }
    const fresh = closed(state).filter((i) => !known.includes(i))
    return pick(fresh.length ? fresh : closed(state))
  },
  timeout(state, side, ctx) {
    const list = closed(state)
    const next = turn(state, side, list[Math.floor(ctx.random() * list.length)])
    next.late = side
    return next
  },
  say(state, side) {
    if (state.late !== null) return { text: 'Time ran out for {who}: a card was turned for them.', vars: { who: `{p${state.late}}` } }
    return state.again && state.next === side ? 'You found a pair: play again.' : null
  },
  leave(state, side) {
    state.here[side] = false
    const left = sides(state)
    if (left.length < 2) state.winners = left
    else if (state.next === side) {
      if (state.first !== null) state.seen.push(state.first)
      state.first = null
      state.again = false
      state.next = after(state, side)
    }
    return state
  },
})
