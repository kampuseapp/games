import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fuzz, startGame, type TestGame } from '@kampuse/games-kit/testing'
import rules, { MATCH_ROUNDS, MIN_CUT_CARDS, MAX_CUT_CARDS, type State, type Move, type View } from './rules'

type Game = TestGame<State, Move, View>
function ready(game: Game, cut = 26) {
  while (game.view(game.turn[0] ?? null).phase !== 'play') {
    const side = game.turn[0]
    const phase = game.view(side ?? null).phase
    const move = phase === 'shuffle' ? { type: 'shuffle' } : { type: 'cut', position: cut }
    assert.deepEqual(game.move(side, move as never), { ok: true })
  }
  return game
}

function playDeck(game: Game, targetRound = 1) {
  let steps = 0
  while (game.view(game.turn[0] ?? null).round === targetRound && game.view(game.turn[0] ?? null).phase === 'play') {
    const side = game.turn[0]
    assert.ok(side !== undefined)
    assert.deepEqual(game.move(side, { type: 'play', card: 0 }), { ok: true })
    steps += 1
    assert.ok(steps < 200)
  }
  return steps
}

test('a two-player round begins with a real shuffle, cut, and 4-card deal', () => {
  const game = startGame(rules, { players: 2, seed: 7 })
  assert.equal(game.view(0).phase, 'shuffle')
  assert.equal(game.view(0).stockCount, 0)
  assert.deepEqual(game.move(0, { type: 'shuffle' }), { ok: true })
  assert.equal(game.view(1).phase, 'cut')
  assert.equal(game.view(1).stockCount, 52)
  assert.deepEqual(game.move(1, { type: 'cut', position: 26 }), { ok: true })
  const view = game.view(0)
  assert.equal(view.phase, 'play')
  assert.equal(view.round, 1)
  assert.equal(view.dealNumber, 1)
  assert.equal(view.hand.length, 4)
  assert.equal(view.stockCount, 40)
  assert.notEqual(view.pileTop?.rank, 11)
  assert.notEqual(view.bottomCard?.rank, 11)
})

test('cut bounds are enforced and only the cutter can cut', () => {
  const game = startGame(rules, { players: 2, seed: 8 })
  game.move(0, { type: 'shuffle' })
  assert.deepEqual(game.move(0, { type: 'cut', position: 26 }), { refused: 'Not your turn.' })
  assert.deepEqual(game.move(1, { type: 'cut', position: MIN_CUT_CARDS - 1 }), { refused: `Choose a cut between ${MIN_CUT_CARDS} and ${MAX_CUT_CARDS} cards.` })
})

test('cutting preserves the packet order and moves the first non-Jack to the stock bottom', () => {
  const game = startGame(rules, { players: 2, seed: 21 })
  game.move(0, { type: 'shuffle' })
  const before = [...game.state.stock]
  const position = 26
  const packet = before.slice(0, position)
  const remainder = before.slice(position)
  let reserveIndex = packet.length - 1
  while (reserveIndex >= 0 && packet[reserveIndex].rank === 11) reserveIndex -= 1
  const reserve = packet[reserveIndex]
  assert.ok(reserve)
  const expectedStock = [...remainder, ...packet.slice(0, reserveIndex), ...packet.slice(reserveIndex + 1)]
  game.move(1, { type: 'cut', position })
  assert.deepEqual(game.state.stock, expectedStock.slice(12))
  assert.deepEqual(game.state.bottomCard, reserve)
})

test('the stock count drops by one full hand batch at every redeal', () => {
  const game = ready(startGame(rules, { players: 2, seed: 42 }))
  assert.equal(game.view(0).stockCount, 40)
  for (let play = 0; play < 8; play += 1) {
    const side = game.turn[0]!
    assert.deepEqual(game.move(side, { type: 'play', card: 0 }), { ok: true })
  }
  const view = game.view(game.turn[0]!)
  assert.equal(view.dealNumber, 2)
  assert.equal(view.stockCount, 32)
  assert.equal(view.handCounts[0], 4)
  assert.equal(view.handCounts[1], 4)
})

test('each complete deck ends one round; the match ends after exactly three', () => {
  const game = ready(startGame(rules, { players: 2, seed: 22 }))
  const firstRoundPlays = playDeck(game)
  assert.ok(firstRoundPlays >= 48)
  let view: View = game.view(game.turn[0] ?? null)
  assert.equal(view.phase, 'shuffle')
  assert.equal(view.round, 2)
  assert.equal(view.roundHistory.length, 1)
  assert.ok(view.scores.some((score) => score > 0))
  for (let round = 2; round <= MATCH_ROUNDS; round += 1) {
    ready(game)
    const plays = playDeck(game, round)
    assert.ok(plays >= 48)
    if (round < MATCH_ROUNDS) assert.equal(game.over, null)
  }
  view = game.view(0)
  assert.equal(view.phase, 'finished')
  assert.equal(view.roundHistory.length, 3)
  assert.equal(view.stockCount, 0)
  assert.equal(game.replays(), true)
})

test('a four-player game defaults to partners without an in-game settings prompt', () => {
  const game = startGame(rules, { players: 4, seed: 3 })
  assert.equal(game.view(0).phase, 'shuffle')
  assert.equal(game.view(0).mode, 'teams')
  assert.equal(game.view(0).scores.length, 2)
  game.move(0, { type: 'shuffle' })
  assert.equal(game.view(3).phase, 'cut')
})

test('in four-player play, the dealer left cuts and the dealer right starts', () => {
  const game = startGame(rules, { players: 4, seed: 31 })
  game.move(0, { type: 'shuffle' })
  assert.deepEqual(game.turn, [3])
  game.move(3, { type: 'cut', position: 26 })
  assert.deepEqual(game.turn, [1])
  assert.equal(game.view(1).phase, 'play')
})

test('captured-card points and card counts appear in the live table view', () => {
  const game = ready(startGame(rules, { players: 2, seed: 18 }))
  const side = game.turn[0]!
  const card = { rank: 5, suit: 'clubs' as const }
  game.state.pile = [{ ...card }]
  game.state.hands[side][0] = { ...card }
  assert.deepEqual(game.move(side, { type: 'play', card: 0 }), { ok: true })
  const view = game.view(side)
  assert.equal(view.scores[side], 0, 'round points are only finalized at the end of a deck')
  assert.equal(view.liveScores[side], 100, 'a same-rank pişti gives immediate score feedback at 10×')
  assert.equal(view.capturedCounts[side], 2)
})

test('random games finish cleanly in every supported seat count', () => {
  for (const players of [2, 3, 4]) {
    const report = fuzz(rules, { games: 30, players })
    assert.deepEqual(report.problems, [])
    assert.equal(report.ended, 30)
  }
})
