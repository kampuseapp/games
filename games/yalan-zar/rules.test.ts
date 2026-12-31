import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fuzz } from '@kampuse/games-kit/testing'
import rules, { type Move, type State } from './rules'

const ctx = { players: 3, random: () => 0.5, now: 0 }
const game = (over: Partial<State> = {}): State => ({ dice: [[1, 4, 4], [2, 3, 5], [4, 6]], here: [true, true, true], next: 0, round: 1, bid: null, shown: null, late: null, winners: null, ...over })
const move = (state: State, side: number, what: Move) => rules.move(state, side, what, ctx)

test('a bid must be raised: more dice, or a higher number', () => {
  const bid = { count: 2, face: 4, by: 2 }
  for (const what of [{ count: 2, face: 4 }, { count: 1, face: 6 }, { count: 2, face: 3 }, { count: 9, face: 6 }, { count: 3, face: 1 }]) assert.ok('refused' in move(game({ bid }), 0, what))
  for (const what of [{ count: 2, face: 5 }, { count: 3, face: 2 }]) assert.ok(!('refused' in move(game({ bid }), 0, what)))
})
test('ones count as any number, and whoever was wrong loses a die', () => {
  // Fours: 4 4 and the wild one, and one more: four of them.
  const right = move(game({ bid: { count: 4, face: 4, by: 2 } }), 0, { liar: true }) as State
  assert.deepEqual([right.shown?.total, right.shown?.loser, right.dice.map((d) => d.length), right.next], [4, 0, [2, 3, 2], 0])
  const bluff = move(game({ bid: { count: 5, face: 4, by: 2 } }), 0, { liar: true }) as State
  assert.deepEqual([bluff.shown?.loser, bluff.next], [2, 2])
})
test('the last one with dice wins', () => {
  const end = move(game({ dice: [[2], [3], []], here: [true, true, false], bid: { count: 2, face: 6, by: 1 } }), 0, { liar: true }) as State
  assert.deepEqual(rules.result(end), { winners: [0] })
})
test('nobody is sent anybody else\'s dice, until a bid is called', () => {
  const view = rules.view(game(), 1)
  assert.deepEqual([view.mine, view.counts, view.shown], [[2, 3, 5], [3, 3, 2], null])
  assert.deepEqual(rules.view(game(), null).mine, [])
})
test('whoever leaves takes their bid along', () => {
  const state = rules.leave!(game({ bid: { count: 2, face: 4, by: 2 } }), 2, ctx)
  assert.deepEqual([state.bid, state.here, rules.result(state)], [null, [true, true, false], null])
})
test('a robot calls what cannot be', () => {
  assert.deepEqual(rules.bot!(game({ dice: [[2], [3], [4]], bid: { count: 3, face: 6, by: 2 } }), 0, 'high', ctx), { liar: true })
})
test('games for two, three and four come to an end', () => {
  for (const players of [2, 3, 4]) assert.deepEqual(fuzz(rules, { games: 80, players }).problems, [])
})
