import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fuzz, startGame } from '@kampuse/games-kit/testing'
import rules from './rules'

/** Plays columns in turn, whoever starts, and gives the game back. */
function played(...cols: number[]) {
  const game = startGame(rules, { players: 2, seed: 7 })
  const first = game.turn[0]
  for (const col of cols) assert.deepEqual(game.move(game.turn[0], { col }), { ok: true })
  return { game, first }
}

test('a piece falls to the lowest empty place', () => {
  const { game, first } = played(3, 3)
  assert.equal(game.view(null).cells[5 * 7 + 3], first)
  assert.equal(game.view(null).cells[4 * 7 + 3], 1 - first)
})
test('four side by side, on top of each other, or slanting either way wins', () => {
  for (const cols of [[0, 0, 1, 1, 2, 2, 3], [0, 1, 0, 1, 0, 1, 0], [0, 1, 1, 2, 2, 3, 2, 3, 3, 6, 3], [6, 5, 5, 4, 4, 3, 4, 3, 3, 0, 3]]) {
    const { game, first } = played(...cols)
    assert.deepEqual(game.over, { winners: [first] }, cols.join())
    assert.equal(game.view(null).line?.length, 4)
  }
})
test('a full column and a column that is not there are turned down', () => {
  const { game } = played(0, 0, 0, 0, 0, 0)
  assert.ok('refused' in game.move(game.turn[0], { col: 0 }))
  for (const col of [-1, 7, 1.5, '3', null]) assert.ok('refused' in game.move(game.turn[0], { col } as never))
})
test('five hundred games come to an end', () => {
  assert.deepEqual(fuzz(rules, { games: 500, players: 2 }).problems, [])
})
