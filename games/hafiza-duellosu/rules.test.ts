import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fuzz, startGame } from '@kampuse/games-kit/testing'
import rules from './rules'

function findMatchingPair(cards: string[], matched: boolean[], exclude = -1): [number, number] {
  for (let i = 0; i < cards.length; i++) {
    if (matched[i] || i === exclude) continue
    for (let j = i + 1; j < cards.length; j++) {
      if (!matched[j] && j !== exclude && cards[i] === cards[j]) return [i, j]
    }
  }
  throw new Error('No matching pair found')
}

function findMismatchPair(cards: string[], matched: boolean[]): [number, number] {
  for (let i = 0; i < cards.length; i++) {
    if (matched[i]) continue
    for (let j = i + 1; j < cards.length; j++) {
      if (!matched[j] && cards[i] !== cards[j]) return [i, j]
    }
  }
  throw new Error('No mismatch pair found')
}

test('view hides unflipped and unmatched cards', () => {
  const game = startGame(rules, { players: 2, seed: 7 })
  const firstPlayer = game.turn[0]
  const otherPlayer = 1 - firstPlayer

  const initialView = game.view(otherPlayer)
  assert.equal(initialView.visible.length, 16)
  assert.ok(initialView.visible.every((v) => v === null))
  assert.equal('cards' in (initialView as Record<string, unknown>), false)

  assert.deepEqual(game.move(firstPlayer, { card: 3 }), { ok: true })
  const afterOne = game.view(otherPlayer)
  assert.equal(afterOne.visible[3], game.state.cards[3])
  assert.equal(afterOne.visible.filter((v) => v !== null).length, 1)
  assert.deepEqual(game.turn, [firstPlayer])
})

test('matching a pair awards +1 score and keeps turn (extra turn)', () => {
  const game = startGame(rules, { players: 2, seed: 11 })
  const p = game.turn[0]
  const [a, b] = findMatchingPair(game.state.cards, game.state.matched)

  assert.deepEqual(game.move(p, { card: a }), { ok: true })
  assert.deepEqual(game.turn, [p])
  assert.deepEqual(game.move(p, { card: b }), { ok: true })

  const v = game.view(null)
  assert.equal(v.scores[p], 1)
  assert.equal(v.matched[a], true)
  assert.equal(v.matched[b], true)
  assert.equal(v.first, null)
  assert.equal(v.lastPair, null)
  assert.deepEqual(game.turn, [p])
})

test('mismatch reveals lastPair and passes turn, clearing on next first flip', () => {
  const game = startGame(rules, { players: 3, seed: 5 })
  const p0 = game.turn[0]
  const p1 = (p0 + 1) % 3
  const [a, b] = findMismatchPair(game.state.cards, game.state.matched)

  assert.deepEqual(game.move(p0, { card: a }), { ok: true })
  assert.deepEqual(game.move(p0, { card: b }), { ok: true })

  const afterMismatch = game.view(null)
  assert.deepEqual(afterMismatch.lastPair, [a, b])
  assert.equal(afterMismatch.visible[a], game.state.cards[a])
  assert.equal(afterMismatch.visible[b], game.state.cards[b])
  assert.equal(afterMismatch.first, null)
  assert.deepEqual(game.turn, [p1])

  // Next player's first flip clears lastPair.
  const nextCard = game.state.matched.findIndex((m) => !m)
  assert.deepEqual(game.move(p1, { card: nextCard }), { ok: true })
  assert.equal(game.view(null).lastPair, null)
})

test('game ends with highest scorer winning, or empty winners on tie', () => {
  // Single winner: first player matches all 8 pairs.
  const winGame = startGame(rules, { players: 2, seed: 3 })
  const p = winGame.turn[0]
  while (!winGame.over) {
    const [a, b] = findMatchingPair(winGame.state.cards, winGame.state.matched)
    assert.deepEqual(winGame.move(p, { card: a }), { ok: true })
    assert.deepEqual(winGame.move(p, { card: b }), { ok: true })
  }
  assert.deepEqual(winGame.over, { winners: [p] })
  assert.deepEqual(winGame.turn, [])
  assert.ok(winGame.replays())

  // Draw: two players each match 4 pairs.
  const drawGame = startGame(rules, { players: 2, seed: 19 })
  let current = drawGame.turn[0]
  for (let pairs = 0; pairs < 4; pairs++) {
    const [a, b] = findMatchingPair(drawGame.state.cards, drawGame.state.matched)
    drawGame.move(current, { card: a })
    drawGame.move(current, { card: b })
  }
  // Force turn pass via mismatch so the other player can match the remaining 4 pairs.
  const [m1, m2] = findMismatchPair(drawGame.state.cards, drawGame.state.matched)
  drawGame.move(current, { card: m1 })
  drawGame.move(current, { card: m2 })
  current = drawGame.turn[0]
  while (!drawGame.over) {
    const [a, b] = findMatchingPair(drawGame.state.cards, drawGame.state.matched)
    drawGame.move(current, { card: a })
    drawGame.move(current, { card: b })
  }
  assert.deepEqual(drawGame.view(null).scores, [4, 4])
  assert.deepEqual(drawGame.over, { winners: [] })
  assert.ok(drawGame.replays())
})

test('invalid, same-first, already-matched, and out-of-turn moves are refused', () => {
  const game = startGame(rules, { players: 2, seed: 13 })
  const p0 = game.turn[0]
  const p1 = 1 - p0

  assert.deepEqual(game.move(p1, { card: 0 }), { refused: 'Not your turn.' })
  assert.deepEqual(game.move(p0, { card: -1 }), { refused: 'Pick a card.' })
  assert.deepEqual(game.move(p0, { card: 16 }), { refused: 'Pick a card.' })
  assert.deepEqual(game.move(p0, { card: 1.5 }), { refused: 'Pick a card.' })
  assert.deepEqual(game.move(p0, 'bad' as never), { refused: 'Pick a card.' })

  const [a, b] = findMatchingPair(game.state.cards, game.state.matched)
  assert.deepEqual(game.move(p0, { card: a }), { ok: true })
  assert.deepEqual(game.move(p0, { card: a }), { refused: 'Pick a different card.' })
  assert.deepEqual(game.move(p0, { card: b }), { ok: true })
  assert.deepEqual(game.move(p0, { card: a }), { refused: 'That card is already matched.' })
})

test('timeout flips a legal card', () => {
  const game = startGame(rules, { players: 2, seed: 23 })
  const p = game.turn[0]
  game.timeout(p)
  const v = game.view(null)
  assert.ok(v.first !== null)
  assert.equal(v.visible.filter((c) => c !== null).length, 1)
  assert.deepEqual(game.turn, [p])

  // Second timeout completes the pair attempt.
  game.timeout(p)
  assert.equal(game.view(null).first, null)
})

test('leave removes player and awards win when 1 active remains', () => {
  const twoP = startGame(rules, { players: 2, seed: 31 })
  const p0 = twoP.turn[0]
  const p1 = 1 - p0
  twoP.leave(p0)
  assert.deepEqual(twoP.over, { winners: [p1] })
  assert.deepEqual(twoP.turn, [])

  const threeP = startGame(rules, { players: 3, seed: 31 })
  const active = threeP.turn[0]
  const next = (active + 1) % 3
  threeP.move(active, { card: 0 })
  threeP.leave(active)
  assert.equal(threeP.over, null)
  assert.equal(threeP.view(null).first, null)
  assert.deepEqual(threeP.turn, [next])
})

test('fuzz 2 and 4 players complete with no problems', () => {
  const r2 = fuzz(rules, { games: 200, players: 2 })
  assert.deepEqual(r2.problems, [])
  assert.equal(r2.ended, 200)

  const r4 = fuzz(rules, { games: 200, players: 4 })
  assert.deepEqual(r4.problems, [])
  assert.equal(r4.ended, 200)
})
