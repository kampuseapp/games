import { defineRules, refuse } from '@kampuse/games-kit/rules'

export const MAX_GUESSES = 20

export type GuessEntry = {
  guess: string
  plus: number
  minus: number
}

export type State = {
  secrets: [string, string]
  history: [GuessEntry[], GuessEntry[]]
  next: 0 | 1
  winners: number[] | null
}

export type Move = {
  guess: string
}

export type View = {
  mySecret: string | null
  secrets: [string, string] | null
  history: [GuessEntry[], GuessEntry[]]
  maxGuesses: number
}

export function isValidGuess(guess: unknown): guess is string {
  if (typeof guess !== 'string' || !/^[1-9][0-9]{3}$/.test(guess)) return false
  return new Set(guess).size === 4
}

export function scoreGuess(secret: string, guess: string): { plus: number; minus: number } {
  let plus = 0
  let minus = 0
  for (let i = 0; i < 4; i++) {
    if (guess[i] === secret[i]) plus++
    else if (secret.includes(guess[i])) minus++
  }
  return { plus, minus }
}

function randomSecret(ctx: { random: () => number }): string {
  const digits = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']
  const firstIdx = 1 + Math.floor(ctx.random() * 9)
  const first = digits.splice(firstIdx, 1)[0]
  let out = first
  for (let i = 0; i < 3; i++) {
    const idx = Math.floor(ctx.random() * digits.length)
    out += digits.splice(idx, 1)[0]
  }
  return out
}

function applyGuess(state: State, side: 0 | 1, guess: string): State {
  const opp: 0 | 1 = side === 0 ? 1 : 0
  const { plus, minus } = scoreGuess(state.secrets[opp], guess)
  state.history[side].push({ guess, plus, minus })
  if (plus === 4) {
    state.winners = [side]
  } else if (state.history[0].length >= MAX_GUESSES && state.history[1].length >= MAX_GUESSES) {
    state.winners = []
  } else {
    state.next = opp
  }
  return state
}

function sampleMoves(state: State, side: number): Move[] {
  if (state.winners !== null || side !== state.next) return []
  const tried = new Set(state.history[side as 0 | 1].map((h) => h.guess))
  const out: Move[] = []
  const offset = state.history[side as 0 | 1].length
  for (let a = 0; a < 9; a++) {
    const d1 = String(1 + ((a + offset) % 9))
    for (let b = 0; b < 10; b++) {
      const d2 = String((b + offset) % 10)
      if (d2 === d1) continue
      for (let c = 0; c < 10; c++) {
        const d3 = String((c + offset) % 10)
        if (d3 === d1 || d3 === d2) continue
        for (let d = 0; d < 10; d++) {
          const d4 = String((d + offset) % 10)
          if (d4 === d1 || d4 === d2 || d4 === d3) continue
          const guess = d1 + d2 + d3 + d4
          if (!tried.has(guess)) {
            out.push({ guess })
            if (out.length >= 15) return out
          }
        }
      }
    }
  }
  return out
}

export default defineRules<State, Move, View>({
  setup: (ctx) => ({
    secrets: [randomSecret(ctx), randomSecret(ctx)],
    history: [[], []],
    next: ctx.random() < 0.5 ? 0 : 1,
    winners: null,
  }),

  turn: (state) => (state.winners ? [] : [state.next]),

  move(state, side, move) {
    const guess = typeof move === 'object' && move !== null ? move.guess : undefined
    if (!isValidGuess(guess)) return refuse('Invalid guess.')
    return applyGuess(state, side as 0 | 1, guess)
  },

  moves: (state, side) => sampleMoves(state, side),

  view: (state, side) => ({
    mySecret: side === 0 || side === 1 ? state.secrets[side] : null,
    secrets: state.winners !== null ? [state.secrets[0], state.secrets[1]] : null,
    history: [
      state.history[0].map((e) => ({ ...e })),
      state.history[1].map((e) => ({ ...e })),
    ],
    maxGuesses: MAX_GUESSES,
  }),

  result: (state) => (state.winners ? { winners: state.winners } : null),

  timeout(state, side, ctx) {
    const candidates = sampleMoves(state, side)
    const pick = candidates[Math.floor(ctx.random() * candidates.length)]
    return applyGuess(state, side as 0 | 1, pick.guess)
  },

  leave(state, side) {
    state.winners = [side === 0 ? 1 : 0]
    return state
  },
})
