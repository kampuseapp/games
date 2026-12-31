// Bulls and Cows, both ways at once: each has a secret number of four different digits, and hunts the other's.
import { defineRules, refuse, type Ctx } from '@kampuse/games-kit/rules'

/** How many guesses each has before it is a draw. */
export const GUESSES = 15
/** A guess, how many of its digits are in their right place, and how many are in the number but elsewhere. */
export type Guess = { digits: string; right: number; near: number }
export type State = {
  secrets: [string, string]
  /** What each side has guessed at the other's number. */
  guesses: [Guess[], Guess[]]
  began: 0 | 1
  next: 0 | 1
  /** Whoever began has found it, and the other has one last guess. */
  found: boolean
  late: 0 | 1 | null
  winners: number[] | null
}
export type Move = { digits: string }
/** `secrets`: your own, and the other's once it is over. */
export type View = { secrets: (string | null)[]; guesses: [Guess[], Guess[]] }

export function compare(secret: string, digits: string): { right: number; near: number } {
  let right = 0
  let near = 0
  for (let i = 0; i < 4; i++)
    if (secret[i] === digits[i]) right++
    else if (secret.includes(digits[i])) near++
  return { right, near }
}

/** Every number there is: 1023 to 9876, four different digits. */
const NUMBERS = Array.from({ length: 9000 }, (_, i) => String(i + 1000)).filter((n) => new Set(n).size === 4)
const fits = (guesses: Guess[]) => (n: string) =>
  guesses.every((g) => {
    const c = compare(n, g.digits)
    return c.right === g.right && c.near === g.near
  })
const pick = (ctx: Ctx, list: string[]) => list[Math.floor(ctx.random() * list.length)]

function guess(state: State, side: 0 | 1, digits: string): State {
  const other = side === 0 ? 1 : 0
  const { right, near } = compare(state.secrets[other], digits)
  state.guesses[side].push({ digits, right, near })
  state.late = null
  if (state.found) state.winners = right === 4 ? [] : [other]
  else if (right === 4) {
    if (side === state.began) state.found = true
    else state.winners = [side]
  } else if (side !== state.began && state.guesses[side].length >= GUESSES) state.winners = []
  state.next = other
  return state
}

export default defineRules<State, Move, View>({
  setup(ctx) {
    const began = ctx.random() < 0.5 ? 0 : 1
    return { secrets: [pick(ctx, NUMBERS), pick(ctx, NUMBERS)], guesses: [[], []], began, next: began, found: false, late: null, winners: null }
  },
  turn: (state) => (state.winners ? [] : [state.next]),
  move(state, side, move) {
    const digits = move?.digits
    if (typeof digits !== 'string' || !/^[0-9]{4}$/.test(digits) || new Set(digits).size !== 4) return refuse('Pick four different digits.')
    if (digits[0] === '0') return refuse('The number does not begin with 0.')
    if (state.guesses[side].some((g) => g.digits === digits)) return refuse('You have tried that one.')
    return guess(state, side as 0 | 1, digits)
  },
  // Not all 4,536 of them: some that fit what is known so far.
  moves: (state, side) => {
    const list = NUMBERS.filter(fits(state.guesses[side]))
    const every = Math.max(1, Math.floor(list.length / 24))
    return list.filter((_, i) => i % every === 0).map((digits) => ({ digits }))
  },
  view: (state, side) => ({ secrets: state.secrets.map((s, i) => (i === side || state.winners ? s : null)), guesses: state.guesses }),
  result: (state) => (state.winners ? { winners: state.winners } : null),
  scores: (state) => state.guesses.map((g) => g.length),
  // A robot has only its own guesses to go by. The strong one uses all of them, the weaker ones the last few.
  bot(state, side, level, ctx) {
    const mine = state.guesses[side]
    const list = NUMBERS.filter(fits(mine.slice(-{ low: 1, mid: 3, high: GUESSES }[level]))).filter((n) => !mine.some((g) => g.digits === n))
    return list.length ? { digits: pick(ctx, list) } : null
  },
  timeout(state, side, ctx) {
    const next = guess(state, side as 0 | 1, pick(ctx, NUMBERS.filter((n) => !state.guesses[side].some((g) => g.digits === n))))
    next.late = side as 0 | 1
    return next
  },
  say(state, side) {
    if (state.winners) return null
    if (state.found) return side === state.next ? { text: '{who} found your number. One last guess!', vars: { who: `{p${state.began}}` } } : { text: '{who} has one last guess.', vars: { who: `{p${state.next}}` } }
    return state.late === null ? null : { text: 'Time ran out for {who}: a number was tried for them.', vars: { who: `{p${state.late}}` } }
  },
  leave(state, side) {
    state.winners = [1 - side]
    return state
  },
})
