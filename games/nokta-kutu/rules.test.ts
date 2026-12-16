// Nokta ve Kutu rules tests.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fuzz, startGame } from '@kampuse/games-kit/testing'
import rules from './rules'

function fresh(players = 2, seed = 7) {
  const game = startGame(rules, { players, seed })
  const first = game.turn[0]
  return { game, first, second: (first + 1) % players }
}

// Helper for 4x4 grid edge indices:
// Horizontal edge at dot-row r (0..4), box-col c (0..3): r * 4 + c
const h = (r: number, c: number) => r * 4 + c
// Vertical edge at box-row r (0..3), dot-col c (0..4): 20 + r * 5 + c
const v = (r: number, c: number) => 20 + r * 5 + c

test('completing a box grants score and extra turn', () => {
  const { game, first, second } = fresh(2)
  // Box (0,0) edges: h(0,0), v(0,0), v(0,1), h(1,0)
  assert.deepEqual(game.move(first, { edge: h(0, 0) }), { ok: true })
  assert.deepEqual(game.turn, [second])
  assert.deepEqual(game.move(second, { edge: v(0, 0) }), { ok: true })
  assert.deepEqual(game.turn, [first])
  assert.deepEqual(game.move(first, { edge: v(0, 1) }), { ok: true })
  assert.deepEqual(game.turn, [second])

  // second completes box (0,0) and keeps the turn
  assert.deepEqual(game.move(second, { edge: h(1, 0) }), { ok: true })
  assert.deepEqual(game.turn, [second])
  assert.equal(game.view(null).boxes[0], second)
  assert.equal(game.view(null).scores[second], 1)
  assert.equal(game.view(null).scores[first], 0)
})

test('completing two boxes at once grants +2 score and extra turn', () => {
  const { game } = fresh(2)
  // Set up box (0,0) and box (0,1) sharing vertical edge v(0,1).
  const setupEdges = [
    h(0, 0), // first
    h(0, 1), // second
    v(0, 0), // first
    v(0, 2), // second
    h(1, 0), // first
    h(1, 1), // second
  ]
  for (const edge of setupEdges) {
    assert.deepEqual(game.move(game.turn[0], { edge }), { ok: true })
  }
  const scorer = game.turn[0]
  assert.deepEqual(game.move(scorer, { edge: v(0, 1) }), { ok: true })
  assert.deepEqual(game.turn, [scorer])
  assert.equal(game.view(null).boxes[0], scorer)
  assert.equal(game.view(null).boxes[1], scorer)
  assert.equal(game.view(null).scores[scorer], 2)
})

test('invalid and taken edges are refused without changing state', () => {
  const { game, first, second } = fresh(2)
  assert.deepEqual(game.move(first, { edge: 0 }), { ok: true })
  assert.deepEqual(game.move(second, { edge: 0 }), { refused: 'That edge is taken.' })
  assert.deepEqual(game.move(second, { edge: -1 }), { refused: 'Pick an edge.' })
  assert.deepEqual(game.move(second, { edge: 40 }), { refused: 'Pick an edge.' })
  assert.deepEqual(game.move(second, { edge: 1.5 }), { refused: 'Pick an edge.' })
  assert.deepEqual(game.move(second, 'zero' as never), { refused: 'Pick an edge.' })
  assert.deepEqual(game.move(first, { edge: 1 }), { refused: 'Not your turn.' })
  assert.equal(game.steps.length, 2)
})

test('game ends with highest score winning, and replays cleanly', () => {
  const { game } = fresh(2, 11)
  // Play deterministically until all 16 boxes are claimed.
  // Give side 0 a deliberate edge by always picking the first move; verify score > 0 and valid end.
  while (!game.over) {
    const side = game.turn[0]
    const moves = game.moves(side)
    assert.ok(moves.length > 0)
    assert.deepEqual(game.move(side, moves[0]), { ok: true })
  }
  const scores = game.view(null).scores
  assert.equal(scores[0] + scores[1], 16)
  if (scores[0] === scores[1]) {
    assert.deepEqual(game.over, { winners: [] })
  } else {
    const expected = scores[0] > scores[1] ? 0 : 1
    assert.deepEqual(game.over, { winners: [expected] })
  }
  assert.deepEqual(game.turn, [])
  assert.deepEqual(game.notes, [])
  assert.ok(game.replays())
})

test('all 16 boxes split 8-8 ends in a draw', () => {
  const { game: g2 } = fresh(2, 2)
  for (let e = 0; e < 20; e++) g2.move(g2.turn[0], { edge: e })
  const setup11 = [v(0, 0), v(0, 2), v(0, 4), v(1, 0), v(1, 2), v(1, 4), v(2, 0), v(2, 2), v(2, 4), v(3, 0), v(3, 2)]
  for (const e of setup11) g2.move(g2.turn[0], { edge: e })
  // Now current player closes 8 boxes in rows 0 and 1 (4 edges * 2 boxes = 8):
  const pA = g2.turn[0]
  for (const e of [v(0, 1), v(0, 3), v(1, 1), v(1, 3)]) {
    assert.deepEqual(g2.move(pA, { edge: e }), { ok: true })
  }
  assert.equal(g2.view(null).scores[pA], 8)
  // pA still has the turn; pA plays v(3,4) which closes 0 boxes and passes turn to pB!
  assert.deepEqual(g2.move(pA, { edge: v(3, 4) }), { ok: true })
  const pB = g2.turn[0]
  assert.notEqual(pB, pA)
  // pB closes the remaining 8 boxes in rows 2 and 3:
  for (const e of [v(2, 1), v(2, 3), v(3, 1), v(3, 3)]) {
    assert.deepEqual(g2.move(pB, { edge: e }), { ok: true })
  }
  assert.deepEqual(g2.view(null).scores, [8, 8])
  assert.deepEqual(g2.over, { winners: [] })
})

test('timeout draws a random undrawn edge', () => {
  const { game, first } = fresh(2)
  game.timeout(first)
  const drawn = game.view(null).edges.filter((e) => e !== null).length
  assert.equal(drawn, 1)
  assert.ok(!game.turn.includes(first))
})

test('leave removes player and awards win when 1 remains', () => {
  const { game, first, second } = fresh(2)
  game.leave(first)
  assert.deepEqual(game.over, { winners: [second] })

  // 3-player game: leaving one player continues the game for the remaining 2
  const g3 = startGame(rules, { players: 3, seed: 5 })
  const s0 = g3.turn[0]
  g3.leave(s0)
  assert.equal(g3.over, null)
  assert.ok(!g3.turn.includes(s0))
  const s1 = g3.turn[0]
  g3.leave(s1)
  const survivor = [0, 1, 2].find((s) => s !== s0 && s !== s1)!
  assert.deepEqual(g3.over, { winners: [survivor] })
})

test('fuzz 2 players and 4 players end cleanly with no problems', () => {
  const report2 = fuzz(rules, { games: 250, players: 2 })
  assert.deepEqual(report2.problems, [])
  assert.equal(report2.ended, 250)

  const report4 = fuzz(rules, { games: 250, players: 4 })
  assert.deepEqual(report4.problems, [])
  assert.equal(report4.ended, 250)
})
