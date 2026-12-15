import { defineRules, refuse } from '@kampuse/games-kit/rules'

export type Suit = 'clubs' | 'diamonds' | 'hearts' | 'spades'
export type Card = { rank: number; suit: Suit }
export type Mode = 'teams' | 'solo'
export type Phase = 'shuffle' | 'cut' | 'play' | 'finished'
export type Capture = { kind: 'capture' | 'pişti'; points: number; side: number }
export type RoundSummary = { round: number; points: number[]; cards: number[] }
export type State = {
  players: number
  mode: Mode
  phase: Phase
  dealer: number
  cutPosition: number | null
  bottomCard: Card | null
  stock: Card[]
  hands: Card[][]
  pile: Card[]
  won: Card[][]
  scores: number[]
  pistiPoints: number[]
  next: number
  lastCollector: number | null
  lastPlayed: number
  lastPlayedCard: Card | null
  lastCapture: Capture | null
  lastRound: RoundSummary | null
  roundHistory: RoundSummary[]
  round: number
  dealNumber: number
  winners: number[] | null
}
export type Move =
  | { type: 'shuffle' }
  | { type: 'cut'; position: number }
  | { type: 'play'; card: number }
export type View = {
  players: number
  mode: Mode
  phase: Phase
  dealer: number
  cutter: number
  cutPosition: number | null
  bottomCard: Card | null
  hand: Card[]
  handCounts: number[]
  stockCount: number
  cardsPlayed: number
  pileTop: Card | null
  pileCount: number
  scores: number[]
  liveScores: number[]
  capturedCounts: number[]
  teams: number[][] | null
  round: number
  totalRounds: number
  dealNumber: number
  lastCapture: Capture | null
  lastRound: RoundSummary | null
  roundHistory: RoundSummary[]
  lastPlayedCard: Card | null
  lastPlayedSide: number
  winners: number[] | null
}

const SUITS: Suit[] = ['clubs', 'diamonds', 'hearts', 'spades']
export const MATCH_ROUNDS = 3
export const MIN_CUT_CARDS = 5
export const MAX_CUT_CARDS = 47
const SCORE_SCALE = 10
const INITIAL_TABLE_CARDS = 4
const CARDS_PER_HAND = 4
const PISTI_POINTS = 10 * SCORE_SCALE
const JACK_PISTI_POINTS = 20 * SCORE_SCALE
const MAJORITY_POINTS = 3 * SCORE_SCALE

function shuffledDeck(random: () => number): Card[] {
  const deck = SUITS.flatMap((suit) => Array.from({ length: 13 }, (_, index) => ({ rank: index + 1, suit })))
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1))
    ;[deck[i], deck[j]] = [deck[j], deck[i]]
  }
  return deck
}

function cutter(state: State): number {
  return (state.dealer + state.players - 1) % state.players
}

function remainingCards(state: State): number {
  return state.stock.length + (state.bottomCard ? 1 : 0)
}

function dealInitial(state: State) {
  state.pile = state.stock.splice(0, INITIAL_TABLE_CARDS)
  if (state.pile.at(-1)?.rank === 11) {
    const replacement = state.stock.findIndex((card) => card.rank !== 11)
    if (replacement >= 0) [state.pile[state.pile.length - 1], state.stock[replacement]] = [state.stock[replacement], state.pile[state.pile.length - 1]]
  }

  state.hands = Array.from({ length: state.players }, () => [])
  const order = Array.from({ length: state.players }, (_, offset) => (state.dealer + 1 + offset) % state.players)
  for (let pass = 0; pass < CARDS_PER_HAND; pass += 1) {
    for (const side of order) {
      const card = state.stock.shift()
      if (card) state.hands[side].push(card)
    }
  }
  state.phase = 'play'
  state.dealNumber = 1
  state.next = order[0]
  state.lastCollector = null
  state.lastPlayed = state.dealer
  state.lastPlayedCard = null
  state.lastCapture = null
  state.won = Array.from({ length: state.players }, () => [])
}

function applyCut(state: State, position: number) {
  const packet = state.stock.slice(0, position)
  const remainder = state.stock.slice(position)
  let reserveIndex = packet.length - 1
  while (reserveIndex >= 0 && packet[reserveIndex].rank === 11) reserveIndex -= 1
  const bottomCard = packet[reserveIndex]
  const aboveReserve = packet.slice(0, reserveIndex)
  const belowReserve = packet.slice(reserveIndex + 1)

  // The non-Jack at the bottom of the cut packet becomes the visible bottom card.
  state.stock = [...remainder, ...aboveReserve, ...belowReserve]
  state.bottomCard = bottomCard
  state.cutPosition = position
  dealInitial(state)
}

function entityFor(state: State, side: number): number {
  return state.mode === 'teams' ? side % 2 : side
}

function scoreCount(state: State): number {
  return state.mode === 'teams' ? 2 : state.players
}

function rankPoints(card: Card): number {
  if (card.rank === 1 || card.rank === 11) return SCORE_SCALE
  if (card.rank === 2 && card.suit === 'clubs') return 2 * SCORE_SCALE
  if (card.rank === 10 && card.suit === 'diamonds') return 3 * SCORE_SCALE
  return 0
}

function cardsForEntity(state: State, entity: number): Card[] {
  return state.won.flatMap((cards, side) => (entityFor(state, side) === entity ? cards : []))
}

function liveScores(state: State): number[] {
  return Array.from({ length: scoreCount(state) }, (_, entity) => {
    const roundPoints = state.phase === 'finished'
      ? 0
      : cardsForEntity(state, entity).reduce((sum, card) => sum + rankPoints(card), 0) + (state.pistiPoints[entity] ?? 0)
    return (state.scores[entity] ?? 0) + roundPoints
  })
}

function awardRound(state: State): RoundSummary {
  if (state.pile.length) {
    const collector = state.lastCollector ?? state.lastPlayed
    state.won[collector].push(...state.pile)
    state.pile = []
  }
  const counts = Array.from({ length: scoreCount(state) }, (_, entity) => cardsForEntity(state, entity).length)
  const previousScores = [...state.scores]
  for (let entity = 0; entity < counts.length; entity += 1) {
    state.scores[entity] += cardsForEntity(state, entity).reduce((sum, card) => sum + rankPoints(card), 0)
    state.scores[entity] += state.pistiPoints[entity]
  }
  const max = Math.max(...counts)
  if (counts.filter((count) => count === max).length === 1) {
    state.scores[counts.indexOf(max)] += MAJORITY_POINTS
  }
  return {
    round: state.round,
    points: state.scores.map((score, entity) => score - previousScores[entity]),
    cards: counts,
  }
}

function matchWinners(state: State): number[] {
  const best = Math.max(...state.scores)
  const leaders = state.scores.flatMap((score, entity) => (score === best ? [entity] : []))
  if (leaders.length !== 1) return []
  if (state.mode === 'teams') return leaders[0] === 0 ? [0, 2] : [1, 3]
  return leaders
}

function dealNextHand(state: State) {
  const first = (state.dealer + 1) % state.players
  const order = Array.from({ length: state.players }, (_, offset) => (first + offset) % state.players)
  const cardsInBatch = state.players * CARDS_PER_HAND
  const finalBatch = remainingCards(state) === cardsInBatch
  state.hands = Array.from({ length: state.players }, () => [])

  for (let pass = 0; pass < CARDS_PER_HAND; pass += 1) {
    for (const side of order) {
      const getsBottomCard = finalBatch && state.bottomCard !== null && side === state.dealer && pass === CARDS_PER_HAND - 1
      const card = getsBottomCard ? state.bottomCard : state.stock.shift() ?? null
      if (getsBottomCard) state.bottomCard = null
      if (card) state.hands[side].push(card)
    }
  }
  state.dealNumber += 1
  state.next = first
}

function finishRound(state: State) {
  state.lastRound = awardRound(state)
  state.roundHistory.push(state.lastRound)
  state.pistiPoints = Array(scoreCount(state)).fill(0)

  if (state.round === MATCH_ROUNDS) {
    state.winners = matchWinners(state)
    state.phase = 'finished'
    return
  }

  state.round += 1
  state.dealer = (state.dealer + 1) % state.players
  state.phase = 'shuffle'
  state.cutPosition = null
  state.bottomCard = null
  state.stock = []
  state.hands = Array.from({ length: state.players }, () => [])
  state.pile = []
  state.won = Array.from({ length: state.players }, () => [])
  state.lastCollector = null
  state.lastPlayed = state.dealer
  state.lastPlayedCard = null
  state.lastCapture = null
  state.dealNumber = 0
  state.next = state.dealer
}

function play(state: State, side: number, index: number): State {
  const [card] = state.hands[side].splice(index, 1)
  const top = state.pile[state.pile.length - 1]
  const captures = !!top && (card.rank === top.rank || card.rank === 11)
  state.lastPlayed = side
  state.lastPlayedCard = card
  state.lastCapture = null
  if (captures) {
    const singleCard = state.pile.length === 1
    const pisti = singleCard && card.rank === top.rank
    const collected = [...state.pile, card]
    state.won[side].push(...collected)
    state.pile = []
    state.lastCollector = side
    const points = pisti ? (card.rank === 11 ? JACK_PISTI_POINTS : PISTI_POINTS) : 0
    if (pisti) state.pistiPoints[entityFor(state, side)] += points
    state.lastCapture = { kind: pisti ? 'pişti' : 'capture', points, side }
  } else {
    state.pile.push(card)
  }

  if (state.hands.every((hand) => hand.length === 0)) {
    if (remainingCards(state) > 0) dealNextHand(state)
    else finishRound(state)
  } else state.next = (side + 1) % state.players
  return state
}

function turns(state: State): number[] {
  if (state.winners !== null || state.phase === 'finished') return []
  if (state.phase === 'shuffle') return [state.dealer]
  if (state.phase === 'cut') return [cutter(state)]
  return [state.next]
}

export default defineRules<State, Move, View>({
  setup(ctx) {
    const mode: Mode = ctx.players === 4 ? 'teams' : 'solo'
    const entities = mode === 'teams' ? 2 : ctx.players
    return {
      players: ctx.players,
      mode,
      phase: 'shuffle',
      dealer: 0,
      cutPosition: null,
      bottomCard: null,
      stock: [], hands: [], pile: [], won: [],
      scores: Array(entities).fill(0),
      pistiPoints: Array(entities).fill(0),
      next: 0, lastCollector: null, lastPlayed: 0, lastPlayedCard: null, lastCapture: null,
      lastRound: null, roundHistory: [], round: 1, dealNumber: 0, winners: null,
    }
  },

  turn: turns,

  move(state, side, move, ctx) {
    if (!move || typeof move !== 'object' || Array.isArray(move)) return refuse('Choose a Pişti action.')
    if (state.phase === 'shuffle') {
      if (move.type !== 'shuffle') return refuse('Shuffle the deck before cutting it.')
      state.stock = shuffledDeck(ctx.random)
      state.bottomCard = null
      state.cutPosition = null
      state.phase = 'cut'
      return state
    }
    if (state.phase === 'cut') {
      if (move.type !== 'cut' || !Number.isInteger(move.position) || move.position < MIN_CUT_CARDS || move.position > MAX_CUT_CARDS) {
        return refuse(`Choose a cut between ${MIN_CUT_CARDS} and ${MAX_CUT_CARDS} cards.`)
      }
      applyCut(state, move.position)
      return state
    }
    if (state.phase !== 'play' || move.type !== 'play' || !Number.isInteger(move.card) || move.card < 0 || move.card >= state.hands[side].length) {
      return refuse('Choose a card from your hand.')
    }
    return play(state, side, move.card)
  },

  moves(state, side) {
    if (state.phase === 'shuffle') return [{ type: 'shuffle' }]
    if (state.phase === 'cut') return Array.from({ length: MAX_CUT_CARDS - MIN_CUT_CARDS + 1 }, (_, index) => ({ type: 'cut', position: MIN_CUT_CARDS + index }))
    if (state.phase === 'finished') return []
    return state.hands[side].map((_, card) => ({ type: 'play', card }))
  },

  view(state, side): View {
    const teams = state.mode === 'teams' ? [[0, 2], [1, 3]] : null
    return {
      players: state.players,
      mode: state.mode,
      phase: state.phase,
      dealer: state.dealer,
      cutter: cutter(state),
      cutPosition: state.cutPosition,
      bottomCard: state.bottomCard,
      hand: side === null ? [] : (state.hands[side] ?? []),
      handCounts: Array.from({ length: state.players }, (_, player) => state.hands[player]?.length ?? 0),
      stockCount: remainingCards(state),
      cardsPlayed: state.won.reduce((total, cards) => total + cards.length, 0) + state.pile.length,
      pileTop: state.pile.at(-1) ?? null,
      pileCount: state.pile.length,
      scores: [...state.scores],
      liveScores: liveScores(state),
      capturedCounts: Array.from({ length: scoreCount(state) }, (_, entity) => cardsForEntity(state, entity).length),
      teams,
      round: state.round,
      totalRounds: MATCH_ROUNDS,
      dealNumber: state.dealNumber,
      lastCapture: state.lastCapture,
      lastRound: state.lastRound ? { ...state.lastRound, points: [...state.lastRound.points], cards: [...state.lastRound.cards] } : null,
      roundHistory: state.roundHistory.map((round) => ({ ...round, points: [...round.points], cards: [...round.cards] })),
      lastPlayedCard: state.lastPlayedCard,
      lastPlayedSide: state.lastPlayed,
      winners: state.winners,
    }
  },

  result: (state) => (state.winners !== null ? { winners: state.winners } : null),

  timeout(state, side, ctx) {
    if (state.phase === 'shuffle') {
      state.stock = shuffledDeck(ctx.random)
      state.phase = 'cut'
      return state
    }
    if (state.phase === 'cut') {
      applyCut(state, Math.floor((MIN_CUT_CARDS + MAX_CUT_CARDS) / 2))
      return state
    }
    if (state.phase === 'play') return play(state, side, 0)
    return state
  },

  leave(state, side) {
    state.winners = state.mode === 'teams'
      ? (side % 2 === 0 ? [1, 3] : [0, 2])
      : Array.from({ length: state.players }, (_, player) => player).filter((player) => player !== side)
    state.phase = 'finished'
    return state
  },
})
