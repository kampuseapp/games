// Liar's Dice. A one is wild: it counts as whatever was bid, so bids are of twos to sixes.
import { defineRules, refuse, type Ctx } from '@kampuse/games-kit/rules'

/** Dice each begins with: fewer the more they are, so that a table for four is not an evening. */
const DICE: Record<number, number> = { 2: 5, 3: 4, 4: 3 }
export type Bid = { count: number; face: number; by: number }
/** A bid that was called: everybody's dice as they lay, how many there were, and who lost one. */
export type Shown = { round: number; bid: Bid; caller: number; total: number; loser: number; dice: number[][] }
export type State = {
  dice: number[][]
  /** Who is still at the table with dice. */
  here: boolean[]
  next: number
  round: number
  bid: Bid | null
  shown: Shown | null
  late: { side: number; called: boolean } | null
  winners: number[] | null
}
export type Move = { count: number; face: number } | { liar: true }
export type View = { mine: number[]; counts: number[]; round: number; bid: Bid | null; shown: Shown | null }

const all = (state: State) => state.dice.reduce((n, d) => n + d.length, 0)
export const matching = (dice: number[], face: number) => dice.filter((d) => d === face || d === 1).length
const sides = (state: State) => state.here.flatMap((here, side) => (here ? [side] : []))
function after(state: State, side: number): number {
  const n = state.here.length
  for (let i = 1; i <= n; i++) if (state.here[(side + i) % n]) return (side + i) % n
  return side
}
/** Whether a bid is more than the one before it. */
export const higher = (bid: Bid | null, count: number, face: number) => !bid || count > bid.count || (count === bid.count && face > bid.face)

function roll(state: State, ctx: Ctx) {
  state.dice = state.dice.map((d) => d.map(() => 1 + Math.floor(ctx.random() * 6)).sort((a, b) => a - b))
}

function bids(state: State, side: number, count: number, face: number): State {
  state.bid = { count, face, by: side }
  state.late = null
  state.next = after(state, side)
  return state
}

function call(state: State, caller: number, ctx: Ctx): State {
  const bid = state.bid!
  const total = state.dice.reduce((n, d) => n + matching(d, bid.face), 0)
  const loser = total >= bid.count ? caller : bid.by
  state.shown = { round: state.round, bid, caller, total, loser, dice: state.dice.map((d) => [...d]) }
  state.dice[loser].pop()
  if (!state.dice[loser].length) state.here[loser] = false
  state.bid = null
  state.late = null
  state.round++
  const left = sides(state)
  if (left.length === 1) state.winners = left
  else {
    roll(state, ctx)
    // Whoever lost the die begins, or the next one if it was their last.
    state.next = state.here[loser] ? loser : after(state, loser)
  }
  return state
}

/** How likely at least `need` of `n` unseen dice are the number or wild: one in three each. */
function chance(need: number, n: number): number {
  if (need <= 0) return 1
  let sum = 0
  let ways = 1
  for (let k = 0; k <= n; k++) {
    if (k >= need) sum += ways * (1 / 3) ** k * (2 / 3) ** (n - k)
    ways = (ways * (n - k)) / (k + 1)
  }
  return sum
}

export default defineRules<State, Move, View>({
  setup(ctx) {
    const state: State = {
      dice: Array.from({ length: ctx.players }, () => Array<number>(DICE[ctx.players]).fill(1)),
      here: Array<boolean>(ctx.players).fill(true),
      next: Math.floor(ctx.random() * ctx.players),
      round: 1, bid: null, shown: null, late: null, winners: null,
    }
    roll(state, ctx)
    return state
  },
  turn: (state) => (state.winners ? [] : [state.next]),
  move(state, side, move, ctx) {
    if (move && 'liar' in move) return state.bid ? call(state, side, ctx) : refuse('Nobody has bid yet.')
    const { count, face } = move ?? {}
    if (!Number.isInteger(count) || count < 1 || !Number.isInteger(face) || face < 2 || face > 6) return refuse('Pick how many, and a number from 2 to 6.')
    if (count > all(state)) return refuse('There are only {n} dice on the table.', { n: all(state) })
    if (!higher(state.bid, count, face)) return refuse('Bid more dice, or a higher number.')
    return bids(state, side, count, face)
  },
  moves(state) {
    const most = Math.min(all(state), (state.bid?.count ?? 1) + 2)
    const list: Move[] = state.bid ? [{ liar: true }] : []
    for (let count = state.bid?.count ?? 1; count <= most; count++) for (let face = 2; face <= 6; face++) if (higher(state.bid, count, face)) list.push({ count, face })
    return list
  },
  view: (state, side) => ({ mine: side === null ? [] : state.dice[side], counts: state.dice.map((d) => d.length), round: state.round, bid: state.bid, shown: state.shown }),
  result: (state) => (state.winners ? { winners: state.winners } : null),
  scores: (state) => state.dice.map((d) => d.length),
  // A robot knows its own dice and how many there are. It calls when the bid is unlikely, and raises to what is likeliest, or bluffs a little.
  bot(state, side, level, ctx) {
    const mine = state.dice[side]
    const unseen = all(state) - mine.length
    const odds = (count: number, face: number) => chance(count - matching(mine, face), unseen)
    const wild = { low: 0.5, mid: 0.22, high: 0.1 }[level]
    const { bid } = state
    const raises: { count: number; face: number; odds: number }[] = []
    for (let count = bid?.count ?? 1; count <= Math.min(all(state), (bid?.count ?? 0) + (bid ? 1 : 3)); count++)
      for (let face = 2; face <= 6; face++)
        if (higher(bid, count, face)) raises.push({ count, face, odds: odds(count, face) + (ctx.random() - 0.5) * wild + (bid ? 0 : count * 0.09) })
    raises.sort((a, b) => b.odds - a.odds)
    const best = raises[0]
    if (bid && (!best || 1 - odds(bid.count, bid.face) + (ctx.random() - 0.5) * wild > best.odds)) return { liar: true }
    return { count: best.count, face: best.face }
  },
  timeout(state, side, ctx) {
    const called = !!state.bid
    const next = called ? call(state, side, ctx) : bids(state, side, 1, 2 + Math.floor(ctx.random() * 5))
    next.late = { side, called }
    return next
  },
  say(state) {
    if (!state.late) return null
    return { text: state.late.called ? 'Time ran out for {who}: they called the bid.' : 'Time ran out for {who}: a bid was made for them.', vars: { who: `{p${state.late.side}}` } }
  },
  leave(state, side) {
    state.here[side] = false
    state.dice[side] = []
    const left = sides(state)
    if (left.length < 2) {
      state.winners = left
      state.bid = null
      return state
    }
    // Their bid goes with them, and so does one there are no longer dice enough for.
    if (state.bid && (state.bid.by === side || state.bid.count > all(state))) state.bid = null
    if (state.next === side) state.next = after(state, side)
    return state
  },
})
