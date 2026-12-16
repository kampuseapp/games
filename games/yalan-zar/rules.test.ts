import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fuzz, startGame } from '@kampuse/games-kit/testing'
import rules from './rules'

test('setup deals 5 dice per player and hides opponents dice from view', () => {
  const game = startGame(rules, { players: 4, seed: 7 })
  assert.equal(game.over, null)
  assert.equal(game.turn.length, 1)

  for (let side = 0; side < 4; side++) {
    const v = game.view(side)
    assert.deepEqual(v.diceCounts, [5, 5, 5, 5])
    assert.equal(v.totalDice, 20)
    assert.equal(v.myDice.length, 5)
    assert.ok(v.myDice.every((d) => d >= 1 && d <= 6))
    assert.equal(v.lastRound, null)
    // View only exposes this side's own dice.
    assert.deepEqual(v.myDice, [...game.state.dice[side]])
  }

  const watcher = game.view(null)
  assert.deepEqual(watcher.myDice, [])
  assert.equal(watcher.totalDice, 20)
})

test('valid and invalid bids are enforced', () => {
  const game = startGame(rules, { players: 2, seed: 11 })
  const first = game.turn[0]
  const second = 1 - first

  assert.deepEqual(game.move(first, { kind: 'liar' }), { refused: 'No bid to challenge.' })
  assert.deepEqual(game.move(second, { kind: 'bid', qty: 1, face: 2 }), { refused: 'Not your turn.' })
  assert.deepEqual(game.move(first, { kind: 'bid', qty: 0, face: 2 }), { refused: 'Invalid quantity.' })
  assert.deepEqual(game.move(first, { kind: 'bid', qty: 11, face: 2 }), { refused: 'Invalid quantity.' })
  assert.deepEqual(game.move(first, { kind: 'bid', qty: 1, face: 7 }), { refused: 'Invalid bid.' })

  assert.deepEqual(game.move(first, { kind: 'bid', qty: 2, face: 3 }), { ok: true })
  assert.deepEqual(game.turn, [second])

  assert.deepEqual(game.move(second, { kind: 'bid', qty: 2, face: 3 }), { refused: 'Bid must be higher.' })
  assert.deepEqual(game.move(second, { kind: 'bid', qty: 1, face: 6 }), { refused: 'Bid must be higher.' })
  assert.deepEqual(game.move(second, { kind: 'bid', qty: 2, face: 4 }), { ok: true })
  assert.deepEqual(game.move(first, { kind: 'bid', qty: 3, face: 1 }), { ok: true })
})

test('liar resolution counts wild 1s, reveals dice, and deducts a die', () => {
  const game = startGame(rules, { players: 2, seed: 42 })
  const first = game.turn[0]
  const second = 1 - first

  // Count how many dice match face 3 (including wild 1s) in round 1.
  const actualThrees = game.state.dice.flat().filter((d) => d === 3 || d === 1).length

  // Make an impossible bid (totalDice = 10, bid 10 x 3 when actual < 10, or 1 x 3 when actual >= 1).
  if (actualThrees < 10) {
    assert.deepEqual(game.move(first, { kind: 'bid', qty: 10, face: 3 }), { ok: true })
    assert.deepEqual(game.move(second, { kind: 'liar' }), { ok: true })
    const v = game.view(null)
    assert.ok(v.lastRound !== null)
    assert.equal(v.lastRound.actual, actualThrees)
    assert.equal(v.lastRound.loser, first)
    assert.equal(v.diceCounts[first], 4)
    assert.equal(v.diceCounts[second], 5)
    assert.equal(v.lastRound.dice[first].length, 5)
    assert.equal(v.lastRound.dice[second].length, 5)
  } else {
    assert.deepEqual(game.move(first, { kind: 'bid', qty: 1, face: 3 }), { ok: true })
    assert.deepEqual(game.move(second, { kind: 'liar' }), { ok: true })
    assert.equal(game.view(null).lastRound?.loser, second)
  }

  // Next bid clears lastRound reveal.
  const nextTurn = game.turn[0]
  assert.deepEqual(game.move(nextTurn, { kind: 'bid', qty: 1, face: 2 }), { ok: true })
  assert.equal(game.view(null).lastRound, null)
})

test('eliminating the last opponent wins the game', () => {
  const game = startGame(rules, { players: 2, seed: 99 })
  const first = game.turn[0]
  const second = 1 - first

  // Repeatedly have `first` bid the maximum possible (which is almost certainly false, or if true second loses).
  while (!game.over) {
    const t = game.turn[0]
    const total = game.view(t).totalDice
    if (!game.view(t).bid) {
      game.move(t, { kind: 'bid', qty: total, face: 6 })
    } else {
      game.move(t, { kind: 'liar' })
    }
  }

  assert.ok(game.over !== null)
  assert.equal(game.over.winners.length, 1)
  assert.deepEqual(game.turn, [])
  assert.ok(game.over.winners[0] === first || game.over.winners[0] === second)
  assert.ok(game.replays())
})

test('timeout places opening bid or calls liar when bid exists', () => {
  const game = startGame(rules, { players: 2, seed: 5 })
  const first = game.turn[0]
  const second = 1 - first

  game.timeout(first)
  assert.deepEqual(game.view(null).bid, { qty: 1, face: 2, by: first })
  assert.deepEqual(game.turn, [second])

  game.timeout(second)
  assert.ok(game.view(null).lastRound !== null)
  assert.equal(game.view(null).bid, null)
})

test('leave eliminates player and ends game when 1 active remains', () => {
  const g2 = startGame(rules, { players: 2, seed: 3 })
  const first = g2.turn[0]
  const second = 1 - first
  g2.leave(first)
  assert.deepEqual(g2.over, { winners: [second] })
  assert.deepEqual(g2.turn, [])

  const g4 = startGame(rules, { players: 4, seed: 3 })
  const p0 = g4.turn[0]
  g4.leave(p0)
  assert.equal(g4.over, null)
  assert.equal(g4.view(p0).eliminated[p0], true)
  assert.notEqual(g4.turn[0], p0)
})

test('fuzz 2 and 4 players all end cleanly', () => {
  const r2 = fuzz(rules, { games: 250, players: 2 })
  assert.deepEqual(r2.problems, [])
  assert.equal(r2.ended, 250)

  const r4 = fuzz(rules, { games: 250, players: 4 })
  assert.deepEqual(r4.problems, [])
  assert.equal(r4.ended, 250)
})
