import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fuzz, startGame } from '@kampuse/games-kit/testing'
import rules, { type State } from './rules'

const ctx = { players: 2, random: () => 0.1, now: 0 }
const at = (over: Partial<State>): State => ({ ...rules.setup(ctx), next: 0, ...over })
const play = (state: State, side: number, board: number, cell: number) => rules.move(state, side, { board, cell }, ctx)

test('the square picked is the board played on next', () => {
  const game = startGame(rules, { players: 2, seed: 2 })
  game.move(game.turn[0], { board: 4, cell: 2 })
  assert.equal(game.view(null).on, 2)
  assert.ok('refused' in game.move(game.turn[0], { board: 3, cell: 0 }))
  assert.deepEqual(game.move(game.turn[0], { board: 2, cell: 0 }), { ok: true })
})
test('three in a row takes the board, and being sent there frees the choice', () => {
  const cells = at({}).cells
  cells[36] = cells[37] = 0
  const next = play(at({ cells, on: 4 }), 0, 4, 2) as State
  assert.equal(next.boards[4], 0)
  const free = play({ ...next, on: 2 }, 1, 2, 4) as State
  assert.equal(free.on, null)
  assert.ok('refused' in play(free, 0, 4, 8))
})
test('three boards in a row win', () => {
  const cells = at({}).cells
  cells[72] = cells[73] = 0
  assert.deepEqual(rules.result(play(at({ cells, boards: [0, null, null, null, 0, null, null, null, null], on: 8 }), 0, 8, 2) as State), { winners: [0] })
})
test('a square taken or not there is turned down', () => {
  const cells = at({}).cells
  cells[0] = 1
  assert.ok('refused' in play(at({ cells }), 0, 0, 0))
  for (const cell of [-1, 9, 0.5, null]) assert.ok('refused' in play(at({}), 0, 0, cell as never))
})
test('three hundred games come to an end', () => {
  assert.deepEqual(fuzz(rules, { games: 300, players: 2 }).problems, [])
})
