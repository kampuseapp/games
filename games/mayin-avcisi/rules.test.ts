import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fuzz, startGame } from '@kampuse/games-kit/testing'
import rules, { type State } from './rules'

const ctx = { players: 2, random: () => 0.5, now: 0 }
const field = (mines: number[], over: Partial<State> = {}): State => ({ mines: Array.from({ length: 49 }, (_, i) => mines.includes(i)), by: Array(49).fill(null), hits: [0, 0], next: 0, last: null, late: null, winners: null, ...over })
const step = (state: State, side: number, square: number) => rules.move(state, side, { square }, ctx) as State

test('it begins with a patch open, nobody\'s, and no mine in it', () => {
  for (let seed = 0; seed < 60; seed++) {
    const game = startGame(rules, { players: 2, seed })
    const { squares, by } = game.view(null)
    const open = squares.filter((s) => s !== null)
    assert.ok(open.length >= 6 && open.length <= 14 && !open.includes('mine'))
    assert.ok(by.every((b) => b === null || b === -1))
  }
})
test('nothing of a closed square is sent, and the mines only at the end', () => {
  const state = field([0, 48])
  assert.ok(rules.view(state, 0).squares.every((s) => s === null))
  assert.deepEqual(rules.view(state, 0).rest, [])
  assert.deepEqual(rules.view({ ...state, winners: [0] }, 0).rest, [0, 48])
})
test('a square with no mine near opens its neighbours, for whoever tapped it', () => {
  const state = step(field([0, 1, 2]), 0, 48)
  assert.deepEqual(rules.scores!(state), [46, 0])
  assert.deepEqual(state.winners, [0])
})
test('the third mine loses', () => {
  const state = step(field([5, 6, 7], { hits: [2, 0] }), 0, 5)
  assert.deepEqual(state.winners, [1])
})
test('a robot that reads well does not step on a mine it can know', () => {
  let state = field([0, 6, 42, 48, 24])
  state = step({ ...state, by: state.by.map((_, i) => (i === 24 || [0, 6, 42, 48].includes(i) ? null : -1)) }, 0, 24)
  assert.equal(state.hits[0], 1)
  const mixed = field([0], { by: Array.from({ length: 49 }, (_, i) => (i === 0 || i === 40 ? null : -1)) })
  for (let n = 0; n < 10; n++) assert.equal(rules.bot!(mixed, 0, 'high', { ...ctx, random: () => n / 10 })?.square, 40)
})
test('three hundred games come to an end', () => {
  assert.deepEqual(fuzz(rules, { games: 300, players: 2 }).problems, [])
})
