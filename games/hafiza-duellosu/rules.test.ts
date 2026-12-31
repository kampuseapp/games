import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fuzz, startGame } from '@kampuse/games-kit/testing'
import rules, { CARDS, type State } from './rules'

const ctx = { players: 3, random: () => 0.4, now: 0 }
const at = (over: Partial<State>): State => ({ ...rules.setup(ctx), cards: Array.from({ length: CARDS }, (_, i) => i >> 1), next: 0, ...over })
const flip = (state: State, side: number, card: number) => {
  const out = rules.move(state, side, { card }, ctx)
  assert.ok(!('refused' in out))
  return out as State
}

test('a pair is kept and gives another turn; two that differ pass it on', () => {
  let state = flip(flip(at({}), 0, 4), 0, 5)
  assert.deepEqual([state.owner[4], state.owner[5], state.next], [0, 0, 0])
  state = flip(flip(state, 0, 0), 0, 2)
  assert.deepEqual([state.owner[0], state.missed, state.next], [null, [0, 2], 1])
})
test('nobody is ever sent a card that has not been turned over', () => {
  const state = flip(at({}), 0, 4)
  for (const side of [0, 1, 2, null]) assert.deepEqual(rules.view(state, side).cards.flatMap((c, i) => (c === null ? [] : [i])), [4])
})
test('a taken card and the same card twice are turned down', () => {
  const state = flip(at({}), 0, 4)
  assert.ok('refused' in rules.move(state, 0, { card: 4 }, ctx))
  assert.ok('refused' in rules.move(at({ owner: Array(CARDS).fill(1) }), 0, { card: 4 }, ctx))
})
test('a robot picks a pair it has seen, and only what was seen', () => {
  assert.equal(rules.bot!(at({ seen: [2, 9, 3] }), 0, 'high', ctx)?.card, 2)
  assert.equal(rules.bot!(at({ seen: [2], first: 3 }), 0, 'high', ctx)?.card, 2)
})
test('level at the top wins together', () => {
  const owner = Array.from({ length: CARDS }, (_, i) => (i < 8 ? 0 : i < 14 ? 1 : i < 18 ? 2 : null))
  const state = flip(flip(at({ owner, next: 1 }), 1, 18), 1, 19)
  assert.deepEqual(rules.result(state), { winners: [0, 1] })
})
test('games for two, three and four come to an end', () => {
  for (const players of [2, 3, 4]) assert.deepEqual(fuzz(rules, { games: 80, players }).problems, [])
  assert.ok(startGame(rules, { players: 2, seed: 1 }).turn.length)
})
