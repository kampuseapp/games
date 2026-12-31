// Turkish Mangala. The pits go round: 0 to 5 are side 0's and 6 its treasury, 7 to 12 are side 1's and 13 its treasury.
import { defineRules, refuse } from '@kampuse/games-kit/rules'

type Side = 0 | 1
export type Last = { side: Side; pit: number; again: boolean; took: number }
export type State = { pits: number[]; next: Side; last: Last | null; winners: number[] | null; late: Side | null }
export type Move = { pit: number }
export type View = { pits: number[]; last: Last | null }

export const treasury = (side: number) => (side === 0 ? 6 : 13)
const pitsOf = (side: number) => [0, 1, 2, 3, 4, 5].map((i) => (side === 0 ? i : i + 7))
const other = (side: Side): Side => (side === 0 ? 1 : 0)

/** A pit sown: the board after every stone, then after what was taken. The screen shows them one after the other. */
export function sow(from: number[], side: Side, pit: number): { steps: number[][]; again: boolean; took: number; over: boolean } {
  const pits = [...from]
  const steps: number[][] = []
  const mine = treasury(side)
  const hand = pits[pit]
  // The first stone stays in its pit, unless it is the only one.
  pits[pit] = hand > 1 ? 1 : 0
  steps.push([...pits])
  let at = pit
  for (let left = hand > 1 ? hand - 1 : 1; left > 0; left--) {
    do at = (at + 1) % 14
    while (at === treasury(other(side)))
    pits[at]++
    steps.push([...pits])
  }
  let took = 0
  const across = 12 - at
  if (pitsOf(other(side)).includes(at) && pits[at] % 2 === 0) {
    took = pits[at]
    pits[at] = 0
  } else if (pitsOf(side).includes(at) && pits[at] === 1 && pits[across] > 0) {
    took = 1 + pits[across]
    pits[at] = pits[across] = 0
  }
  if (took) {
    pits[mine] += took
    steps.push([...pits])
  }
  // Whose pits are empty takes what is left in the other's.
  const empty = ([side, other(side)] as Side[]).find((s) => pitsOf(s).every((i) => !pits[i]))
  if (empty !== undefined) {
    let rest = 0
    for (const i of pitsOf(other(empty))) {
      rest += pits[i]
      pits[i] = 0
    }
    pits[treasury(empty)] += rest
    if (rest) steps.push([...pits])
  }
  return { steps, again: at === mine, took, over: empty !== undefined }
}

const full = (state: State, side: number) => pitsOf(side).filter((i) => state.pits[i] > 0)

function played(state: State, side: Side, pit: number): State {
  const { steps, again, took, over } = sow(state.pits, side, pit)
  state.pits = steps[steps.length - 1]
  state.last = { side, pit, again: again && !over, took }
  state.late = null
  if (over) {
    const [a, b] = [state.pits[6], state.pits[13]]
    state.winners = a === b ? [] : [a > b ? 0 : 1]
  } else state.next = again ? side : other(side)
  return state
}

export default defineRules<State, Move, View>({
  setup: (ctx) => ({ pits: [4, 4, 4, 4, 4, 4, 0, 4, 4, 4, 4, 4, 4, 0], next: ctx.random() < 0.5 ? 0 : 1, last: null, winners: null, late: null }),
  turn: (state) => (state.winners ? [] : [state.next]),
  move(state, side, move) {
    const pit = move?.pit
    if (!pitsOf(side).includes(pit)) return refuse('Pick one of your own pits.')
    if (!state.pits[pit]) return refuse('That pit is empty.')
    return played(state, side as Side, pit)
  },
  moves: (state, side) => full(state, side).map((pit) => ({ pit })),
  view: ({ pits, last }) => ({ pits, last }),
  result: (state) => (state.winners ? { winners: state.winners } : null),
  scores: (state) => [state.pits[6], state.pits[13]],
  good: (state, side) => (state.pits[treasury(side)] - state.pits[treasury(1 - side)]) * 10 + (state.next === side ? 6 : 0) + pitsOf(side).reduce((n, i) => n + state.pits[i], 0),
  timeout(state, side, ctx) {
    const list = full(state, side)
    const next = played(state, side as Side, list[Math.floor(ctx.random() * list.length)])
    next.late = side as Side
    return next
  },
  say(state, side) {
    const { last } = state
    const who = (s: number) => ({ who: `{p${s}}` })
    if (state.late !== null) return { text: 'Time ran out for {who}: a pit was picked for them.', vars: who(state.late) }
    if (last?.again) return last.side === side ? 'Your last stone fell in your treasury: play again.' : { text: '{who} plays again.', vars: who(last.side) }
    if (last?.took) return last.side === side ? { text: 'You took {n} stones.', vars: { n: last.took } } : { text: '{who} took {n} stones.', vars: { ...who(last.side), n: last.took } }
    return null
  },
  leave(state, side) {
    state.winners = [1 - side]
    return state
  },
})
