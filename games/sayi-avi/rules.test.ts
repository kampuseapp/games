import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fuzz } from '@kampuse/games-kit/testing'
import rules, { GUESSES, compare, type State } from './rules'

const ctx = { players: 2, random: () => 0.3, now: 0 }
const game = (over: Partial<State> = {}): State => ({ secrets: ['1234', '5678'], guesses: [[], []], began: 0, next: 0, found: false, late: null, winners: null, ...over })
const guess = (state: State, side: number, digits: string) => rules.move(state, side, { digits }, ctx) as State

test('a digit is counted once: in its place, or elsewhere', () => {
  assert.deepEqual(compare('4712', '4170'), { right: 1, near: 2 })
  assert.deepEqual(compare('4712', '4712'), { right: 4, near: 0 })
  assert.deepEqual(compare('4712', '3568'), { right: 0, near: 0 })
})
test('whoever began finds it: the other has one last guess', () => {
  const found = guess(game(), 0, '5678')
  assert.deepEqual([found.found, found.next, rules.result(found)], [true, 1, null])
  assert.deepEqual(rules.result(guess(structuredClone(found), 1, '1235')), { winners: [0] })
  assert.deepEqual(rules.result(guess(structuredClone(found), 1, '1234')), { winners: [] })
})
test('whoever came second finds it: they win at once', () => {
  assert.deepEqual(rules.result(guess(game({ next: 1 }), 1, '1234')), { winners: [1] })
})
test('the other\'s number is never sent before the end', () => {
  assert.deepEqual(rules.view(game(), 0).secrets, ['1234', null])
  assert.deepEqual(rules.view(game(), null).secrets, [null, null])
  assert.deepEqual(rules.view(game({ winners: [0] }), 0).secrets, ['1234', '5678'])
})
test('no number twice, none with a digit twice, none that begins with 0', () => {
  for (const digits of ['1123', '0123', '123', '12a4', 1234, null]) assert.ok('refused' in rules.move(game(), 0, { digits } as never, ctx), String(digits))
  assert.ok('refused' in rules.move(game({ guesses: [[{ digits: '1234', right: 0, near: 0 }], []] }), 0, { digits: '1234' }, ctx))
})
test('after the last guess of both it is a draw', () => {
  const some = Array.from({ length: GUESSES - 1 }, () => ({ digits: '9870', right: 0, near: 0 }))
  assert.deepEqual(rules.result(guess(game({ guesses: [[...some, some[0]], some], next: 1 }), 1, '9876')), { winners: [] })
})
test('a hundred games come to an end', () => {
  assert.deepEqual(fuzz(rules, { games: 100, players: 2 }).problems, [])
})
