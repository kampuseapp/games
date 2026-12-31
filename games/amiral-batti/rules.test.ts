import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fuzz, startGame } from '@kampuse/games-kit/testing'
import rules, { SIZE, type State } from './rules'

const ctx = { players: 2, random: () => 0.2, now: 0 }
const SHIPS = [[0, 1, 2, 3], [14, 21, 28], [16, 17, 18], [34, 41], [44, 45]]
const game = (over: Partial<State> = {}): State => ({ ships: [SHIPS, SHIPS], shots: [[], []], next: 0, last: null, late: null, winners: null, ...over })
const fire = (state: State, side: number, at: number) => rules.move(state, side, { at }, ctx) as State

test('fleets are laid out whole, inside the sea, and no two ships touch', () => {
  for (let seed = 0; seed < 80; seed++) {
    const { ships } = startGame(rules, { players: 2, seed }).state as State
    for (const fleet of ships) {
      assert.deepEqual(fleet.map((s) => s.length), [4, 3, 3, 2, 2])
      fleet.forEach((a, n) => fleet.slice(n + 1).forEach((b) => a.forEach((i) => b.forEach((j) => {
        const far = Math.max(Math.abs(Math.floor(i / SIZE) - Math.floor(j / SIZE)), Math.abs((i % SIZE) - (j % SIZE)))
        assert.ok(far > 1)
      }))))
    }
  }
})
test('a hit fires again, a miss passes the turn', () => {
  assert.equal(fire(game(), 0, 0).next, 0)
  assert.equal(fire(game(), 0, 6).next, 1)
})
test('a ship that sinks shows, with the water round it', () => {
  const state = fire(game({ shots: [[34], []] }), 0, 41)
  const { marks, ships, afloat } = rules.view(state, 0).seas[1]
  assert.deepEqual([marks[34], marks[41], marks[33], marks[48], marks[27]], ['sunk', 'sunk', 'clear', 'clear', 'clear'])
  assert.deepEqual([ships.map((s) => s.squares), afloat], [[[34, 41]], [4, 3, 3, 2]])
  assert.ok('refused' in rules.move(state, 0, { at: 33 }, ctx))
})
test('the other fleet is never sent, nor either one to somebody watching', () => {
  assert.deepEqual(rules.view(game(), 0).seas.map((s) => s.ships.length), [5, 0])
  assert.deepEqual(rules.view(game(), null).seas.map((s) => s.ships.length), [0, 0])
})
test('the last ship sunk wins', () => {
  assert.deepEqual(rules.result(fire(game({ shots: [[], SHIPS.flat().filter((i) => i !== 45)], next: 1 }), 1, 45)), { winners: [1] })
})
test('a strong robot goes on where it has hit', () => {
  const at = rules.bot!(game({ shots: [[16], []] }), 0, 'high', ctx)?.at
  assert.ok([15, 17, 9, 23].includes(at!))
})
test('two hundred games come to an end', () => {
  assert.deepEqual(fuzz(rules, { games: 200, players: 2 }).problems, [])
})
