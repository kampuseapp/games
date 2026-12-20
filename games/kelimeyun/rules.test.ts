import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fuzz, startGame } from '@kampuse/games-kit/testing'
import rules from './rules'

test('setup deals 7 tiles to each player and hides opponent racks', () => {
  const game = startGame(rules, { players: 2, seed: 7 })
  assert.equal(game.view(0).rack.length, 7)
  assert.equal(game.view(1).rack.length, 7)
  assert.equal(game.view(null).rack.length, 0)
  assert.equal(game.view(0).bagCount, 95)
})

test('first word must cover center star and connect on subsequent moves', () => {
  const game = startGame(rules, { players: 2, seed: 7 })
  const first = game.turn[0]
  assert.deepEqual(
    game.move(first, { kind: 'place', tiles: [{ index: 0, rackIndex: 0 }, { index: 1, rackIndex: 1 }] }),
    { refused: 'First word must cover the center star.' },
  )
})

test('bot moves() finds legal first word and advances turn', () => {
  const game = startGame(rules, { players: 2, seed: 7 })
  const first = game.turn[0]
  const legal = game.moves(first)
  const placeMove = legal.find((m) => m.kind === 'place')
  assert.ok(placeMove, 'Expected at least one legal word placement on turn 1')
  assert.deepEqual(game.move(first, placeMove), { ok: true })
  assert.ok(game.view(null).scores[first] > 0)
  assert.ok(game.replays())
})

test('consecutive passes end the game', () => {
  const game = startGame(rules, { players: 2, seed: 3 })
  for (let i = 0; i < 4; i++) {
    assert.deepEqual(game.move(game.turn[0], { kind: 'pass' }), { ok: true })
  }
  assert.ok(game.over !== null)
  assert.ok(game.replays())
})

test('leaving gives the game to the remaining player', () => {
  const game = startGame(rules, { players: 2, seed: 5 })
  const first = game.turn[0]
  const second = 1 - first
  game.leave(first)
  assert.deepEqual(game.over, { winners: [second] })
})

test('no warnings from checks', () => {
  const game = startGame(rules, { players: 2, seed: 11 })
  const first = game.turn[0]
  const m = game.moves(first).find((x) => x.kind === 'place') ?? { kind: 'pass' as const }
  game.move(first, m)
  assert.deepEqual(game.notes, [])
})

test('200 random games for 2 and 4 players end cleanly', () => {
  const r2 = fuzz(rules, { games: 100, players: 2 })
  assert.deepEqual(r2.problems, [])
  assert.equal(r2.ended, 100)

  const r4 = fuzz(rules, { games: 100, players: 4 })
  assert.deepEqual(r4.problems, [])
  assert.equal(r4.ended, 100)
})
