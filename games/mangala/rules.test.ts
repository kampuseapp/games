import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fuzz } from '@kampuse/games-kit/testing'
import rules, { sow } from './rules'

const end = (pits: number[], side: 0 | 1, pit: number) => {
  const { steps, ...rest } = sow(pits, side, pit)
  return { pits: steps[steps.length - 1], ...rest }
}
test('the first stone stays, the rest go round; a single one just moves on', () => {
  assert.deepEqual(end([4, 4, 4, 4, 4, 4, 0, 4, 4, 4, 4, 4, 4, 0], 0, 0).pits, [1, 5, 5, 5, 4, 4, 0, 4, 4, 4, 4, 4, 4, 0])
  assert.deepEqual(end([1, 2, 4, 4, 4, 4, 0, 4, 4, 4, 4, 4, 4, 0], 0, 0).pits.slice(0, 2), [0, 3])
})
test('the last stone in one\'s own treasury: again', () => {
  assert.equal(end([4, 4, 5, 4, 4, 4, 0, 4, 4, 4, 4, 4, 4, 0], 0, 2).again, true)
  assert.equal(end([4, 4, 4, 4, 4, 4, 0, 4, 4, 5, 4, 4, 4, 0], 1, 9).again, true)
})
test('an even pit of theirs is taken; an odd one is not', () => {
  const pits = [3, 2, 4, 0, 5, 4, 6, 4, 3, 5, 2, 0, 4, 6]
  assert.equal(end(pits, 0, 4).took, 4)
  assert.equal(end(pits.map((n, i) => (i === 8 ? 4 : n)), 0, 4).took, 0)
})
test('an empty pit of one\'s own takes what is across, and only if there is something', () => {
  const pits = [1, 0, 4, 3, 2, 4, 9, 3, 1, 4, 2, 5, 0, 10]
  assert.deepEqual([end(pits, 0, 0).took, end(pits, 0, 0).pits[6]], [6, 15])
  assert.equal(end(pits.map((n, i) => (i === 11 ? 0 : n)), 0, 0).took, 0)
})
test('the other treasury is passed over', () => {
  assert.equal(end([4, 4, 4, 4, 4, 12, 0, 4, 4, 4, 4, 4, 4, 3], 0, 5).pits[13], 3)
})
test('whose pits are empty takes the rest', () => {
  const out = end([0, 0, 0, 0, 0, 1, 20, 2, 0, 1, 0, 3, 0, 21], 0, 5)
  assert.deepEqual([out.pits[6], out.pits[13], out.over], [27, 21, true])
})
test('five hundred games come to an end', () => {
  assert.deepEqual(fuzz(rules, { games: 500, players: 2 }).problems, [])
})
