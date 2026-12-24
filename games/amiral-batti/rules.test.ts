import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fuzz, startGame } from '@kampuse/games-kit/testing'
import rules, { CELL_COUNT, TOTAL_SHIP_CELLS } from './rules'

function fresh(seed = 7) {
  const game = startGame(rules, { players: 2, seed })
  const first = game.turn[0]
  return { game, first, second: 1 - first }
}

test('setup places 14 ship cells per player and hides opponent ships in view', () => {
  const { game, first, second } = fresh()
  const vFirst = game.view(first)
  const vSecond = game.view(second)
  const vWatch = game.view(null)

  assert.equal(vFirst.myShips.length, TOTAL_SHIP_CELLS)
  assert.equal(new Set(vFirst.myShips).size, TOTAL_SHIP_CELLS)
  assert.equal(vSecond.myShips.length, TOTAL_SHIP_CELLS)
  assert.equal(new Set(vSecond.myShips).size, TOTAL_SHIP_CELLS)

  for (const c of [...vFirst.myShips, ...vSecond.myShips]) {
    assert.ok(c >= 0 && c < CELL_COUNT)
  }

  assert.ok(vFirst.myShots.every((m) => m === null))
  assert.ok(vSecond.myShots.every((m) => m === null))
  assert.deepEqual(vWatch.myShips, [])
  assert.ok(vWatch.myShots.every((m) => m === null))
  assert.ok(vWatch.incomingShots.every((m) => m === null))

  // JSON view of first does not contain second's ship positions when no shots fired
  const serializedFirst = JSON.stringify(vFirst)
  assert.ok(!serializedFirst.includes('"ships"'))
})

test('hit keeps turn and miss passes turn', () => {
  const { game, first, second } = fresh()
  const oppShips = new Set(game.view(second).myShips)
  const hitCell = game.view(second).myShips[0]
  const missCell = Array.from({ length: CELL_COUNT }, (_, i) => i).find((i) => !oppShips.has(i))!

  assert.deepEqual(game.move(first, { cell: hitCell }), { ok: true })
  assert.deepEqual(game.turn, [first])
  assert.equal(game.view(first).myShots[hitCell], 'hit')
  assert.equal(game.view(first).oppRemaining, TOTAL_SHIP_CELLS - 1)
  assert.equal(game.view(second).incomingShots[hitCell], 'hit')

  assert.deepEqual(game.move(first, { cell: missCell }), { ok: true })
  assert.deepEqual(game.turn, [second])
  assert.equal(game.view(first).myShots[missCell], 'miss')
  assert.equal(game.view(second).incomingShots[missCell], 'miss')
})

test('sinking all opponent ships wins and marks sunk cells', () => {
  const { game, first, second } = fresh()
  const oppShips = game.view(second).myShips

  for (const cell of oppShips) {
    assert.deepEqual(game.move(first, { cell }), { ok: true })
  }

  assert.deepEqual(game.over, { winners: [first] })
  assert.deepEqual(game.turn, [])
  const vFirst = game.view(first)
  assert.equal(vFirst.oppRemaining, 0)
  for (const cell of oppShips) {
    assert.equal(vFirst.myShots[cell], 'sunk')
  }
  assert.ok(game.replays())
})

test('invalid and duplicate shots are refused without changing state', () => {
  const { game, first, second } = fresh()
  const oppShips = new Set(game.view(second).myShips)
  const missCell = Array.from({ length: CELL_COUNT }, (_, i) => i).find((i) => !oppShips.has(i))!

  assert.deepEqual(game.move(first, { cell: -1 }), { refused: 'Pick a cell.' })
  assert.deepEqual(game.move(first, { cell: CELL_COUNT }), { refused: 'Pick a cell.' })
  assert.deepEqual(game.move(first, { cell: 1.5 }), { refused: 'Pick a cell.' })
  assert.deepEqual(game.move(first, 'bad' as never), { refused: 'Pick a cell.' })
  assert.deepEqual(game.move(second, { cell: 0 }), { refused: 'Not your turn.' })

  assert.deepEqual(game.move(first, { cell: missCell }), { ok: true })
  // Now it's second's turn; first cannot move, and when it's first's turn again, missCell is refused
  const secondMiss = Array.from({ length: CELL_COUNT }, (_, i) => i).find(
    (i) => !new Set(game.view(first).myShips).has(i)
  )!
  assert.deepEqual(game.move(second, { cell: secondMiss }), { ok: true })
  assert.deepEqual(game.move(first, { cell: missCell }), { refused: 'Already shot there.' })
})

test('timeout fires a random unshot cell', () => {
  const { game, first } = fresh()
  game.timeout(first)
  const shots = game.view(first).myShots.filter((m) => m !== null)
  assert.equal(shots.length, 1)
})

test('leaving gives the win to the other side', () => {
  const { game, first, second } = fresh()
  game.leave(first)
  assert.deepEqual(game.over, { winners: [second] })
  assert.deepEqual(game.turn, [])
})

test('no warnings from the checks', () => {
  const { game, first, second } = fresh()
  const oppShips = new Set(game.view(second).myShips)
  const missCell = Array.from({ length: CELL_COUNT }, (_, i) => i).find((i) => !oppShips.has(i))!
  game.move(first, { cell: missCell })
  game.move(second, { cell: 0 })
  assert.deepEqual(game.notes, [])
})

test('300 random games all end with no problems', () => {
  const report = fuzz(rules, { games: 300, players: 2 })
  assert.deepEqual(report.problems, [])
  assert.equal(report.ended, 300)
})
