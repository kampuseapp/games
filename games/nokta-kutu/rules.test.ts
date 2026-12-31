import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fuzz, startGame } from '@kampuse/games-kit/testing'
import rules, { AROUND, LINES } from './rules'

const start = (players: number) => startGame(rules, { players, seed: 3 })

test('every line belongs to one box or two, and every box has four', () => {
  const times = Array.from({ length: LINES }, (_, i) => AROUND.filter((round) => round.includes(i)).length)
  assert.ok(times.every((n) => n === 1 || n === 2))
  assert.equal(times.reduce((a, b) => a + b), 64)
})
test('the fourth side takes the box and another turn', () => {
  const game = start(2)
  const [a, b, c, d] = AROUND[5]
  for (const line of [a, b, c]) {
    const before = game.turn[0]
    game.move(before, { line })
    assert.notEqual(game.turn[0], before)
  }
  const who = game.turn[0]
  game.move(who, { line: d })
  assert.equal(game.view(null).boxes[5], who)
  assert.deepEqual(game.turn, [who])
})
test('a line drawn twice, or one that is not there, is turned down', () => {
  const game = start(3)
  game.move(game.turn[0], { line: 0 })
  assert.ok('refused' in game.move(game.turn[0], { line: 0 }))
  for (const line of [-1, LINES, 0.5, null]) assert.ok('refused' in game.move(game.turn[0], { line } as never))
})
test('level at the top wins together; everyone level is a draw', () => {
  const end = (owners: number[], players: number) => {
    const state = rules.setup({ players, random: () => 0, now: 0 })
    state.lines = state.lines.map((_, i) => (i === 39 ? null : 0))
    state.boxes = AROUND.map((_, i) => (i === 15 ? null : owners[i]))
    state.next = owners[15]
    return rules.result(rules.move(state, owners[15], { line: 39 }, { players, random: () => 0, now: 0 }) as typeof state)?.winners
  }
  assert.deepEqual(end([0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2], 3), [0, 1])
  assert.deepEqual(end([0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1], 2), [])
})
test('games for two, three and four come to an end', () => {
  for (const players of [2, 3, 4]) assert.deepEqual(fuzz(rules, { games: 120, players }).problems, [])
})
