import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fuzz, startGame } from '@kampuse/games-kit/testing'
import rules from './rules'

function fresh(seed = 7) {
  const game = startGame(rules, { players: 2, seed })
  const first = game.turn[0] as 0 | 1
  return { game, first, second: (1 - first) as 0 | 1 }
}

test('pawn movement and winning at goal row', () => {
  const game = startGame(rules, { players: 2, seed: 1 })
  const first = game.turn[0] as 0 | 1
  const second = (1 - first) as 0 | 1
  const dr = first === 0 ? -1 : 1
  let r = first === 0 ? 6 : 0
  let sCol = 3
  for (let i = 0; i < 6; i++) {
    r += dr
    assert.deepEqual(game.move(first, { kind: 'step', r, c: 3 }), { ok: true })
    if (i < 5) {
      sCol = sCol === 3 ? 4 : 3
      assert.deepEqual(game.move(second, { kind: 'step', r: second === 0 ? 6 : 0, c: sCol }), { ok: true })
    }
  }
  assert.deepEqual(game.over, { winners: [first] })
  assert.deepEqual(game.turn, [])
  assert.ok(game.replays())
})

test('wall placement blocks pawn movement and prevents overlapping/crossing', () => {
  const { game, first, second } = fresh()
  const rFirst = first === 0 ? 5 : 0
  assert.deepEqual(game.move(first, { kind: 'wall', r: rFirst, c: 3, dir: 'h' }), { ok: true })
  assert.equal(game.state.wallsLeft[first], 5)

  assert.deepEqual(game.move(second, { kind: 'wall', r: rFirst, c: 3, dir: 'v' }), {
    refused: 'Wall intersection is occupied.',
  })
  assert.deepEqual(game.move(second, { kind: 'wall', r: rFirst, c: 2, dir: 'h' }), {
    refused: 'Wall overlaps an existing wall.',
  })

  assert.deepEqual(game.move(second, { kind: 'step', r: second === 0 ? 5 : 1, c: 3 }), { ok: true })
  const blockedTarget = first === 0 ? 5 : 1
  assert.deepEqual(game.move(first, { kind: 'step', r: blockedTarget, c: 3 }), {
    refused: 'Cannot move there.',
  })
})

test('opponent straight jump', () => {
  const { game, first } = fresh()
  if (first === 0) {
    game.move(0, { kind: 'step', r: 5, c: 3 })
    game.move(1, { kind: 'step', r: 1, c: 3 })
    game.move(0, { kind: 'step', r: 4, c: 3 })
    game.move(1, { kind: 'step', r: 2, c: 3 })
    game.move(0, { kind: 'step', r: 3, c: 3 })
    assert.deepEqual(game.move(1, { kind: 'step', r: 4, c: 3 }), { ok: true })
  } else {
    game.move(1, { kind: 'step', r: 1, c: 3 })
    game.move(0, { kind: 'step', r: 5, c: 3 })
    game.move(1, { kind: 'step', r: 2, c: 3 })
    game.move(0, { kind: 'step', r: 4, c: 3 })
    game.move(1, { kind: 'step', r: 3, c: 3 })
    assert.deepEqual(game.move(0, { kind: 'step', r: 2, c: 3 }), { ok: true })
  }
})

test('diagonal jump when straight jump is blocked by a wall', () => {
  const { game, first } = fresh(7)
  const stepTo = (side: 0 | 1, r: number, c: number) => assert.deepEqual(game.move(side, { kind: 'step', r, c }), { ok: true })
  if (first === 0) {
    stepTo(0, 5, 3)
    stepTo(1, 1, 3)
    stepTo(0, 4, 3)
    stepTo(1, 2, 3)
    assert.deepEqual(game.move(0, { kind: 'wall', r: 1, c: 3, dir: 'h' }), { ok: true })
    stepTo(1, 2, 2)
    stepTo(0, 3, 3)
    stepTo(1, 2, 3)
    assert.deepEqual(game.move(0, { kind: 'step', r: 1, c: 3 }), { refused: 'Cannot move there.' })
    assert.deepEqual(game.move(0, { kind: 'step', r: 2, c: 4 }), { ok: true })
  } else {
    stepTo(1, 1, 3)
    stepTo(0, 5, 3)
    stepTo(1, 2, 3)
    stepTo(0, 4, 3)
    assert.deepEqual(game.move(1, { kind: 'wall', r: 4, c: 3, dir: 'h' }), { ok: true })
    stepTo(0, 4, 2)
    stepTo(1, 3, 3)
    stepTo(0, 4, 3)
    assert.deepEqual(game.move(1, { kind: 'step', r: 5, c: 3 }), { refused: 'Cannot move there.' })
    assert.deepEqual(game.move(1, { kind: 'step', r: 4, c: 4 }), { ok: true })
  }
})

test('BFS refuses wall that traps a player with no path to goal', () => {
  const g = startGame(rules, { players: 2, seed: 1 })
  const f = g.turn[0] as 0 | 1
  const s = (1 - f) as 0 | 1
  assert.deepEqual(g.move(f, { kind: 'wall', r: 0, c: 2, dir: 'v' }), { ok: true })
  assert.deepEqual(g.move(s, { kind: 'wall', r: 0, c: 3, dir: 'v' }), { ok: true })
  assert.deepEqual(g.move(f, { kind: 'wall', r: 1, c: 3, dir: 'h' }), {
    refused: 'Wall blocks all paths.',
  })
})

test('timeout plays a legal step and leave ends the game', () => {
  const { game, first, second } = fresh()
  const before = { ...game.state.pos[first] }
  game.timeout(first)
  const after = game.state.pos[first]
  assert.notDeepEqual(before, after)
  assert.ok(!game.turn.includes(first))

  game.leave(second)
  assert.deepEqual(game.over, { winners: [first] })
})

test('fuzz 250 games with no problems', () => {
  const report = fuzz(rules, { games: 250, players: 2 })
  assert.deepEqual(report.problems, [])
  assert.equal(report.ended, 250)
})
