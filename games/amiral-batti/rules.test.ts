// Amiral Battı rules, tested without a browser.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fuzz, startGame } from '@kampuse/games-kit/testing'
import rules, { FLEET, SIZE, type Move } from './rules'

type Game = ReturnType<typeof startGame<unknown, Move, ReturnType<typeof rules.view>>>

function placeFleet(game: Game, side: number) {
  FLEET.forEach((_, ship) => {
    assert.deepEqual(game.move(side, { type: 'place', ship, row: ship * 2, col: 0, dir: 'h' }), { ok: true })
  })
  assert.deepEqual(game.move(side, { type: 'ready' }), { ok: true })
}

function readyBoth(game: Game) {
  placeFleet(game, 0)
  placeFleet(game, 1)
}

test('both sides place at once, and a fleet stays hidden', () => {
  const game = startGame(rules, { players: 2, seed: 3 })
  assert.deepEqual(game.turn, [0, 1])
  assert.deepEqual(game.move(0, { type: 'place', ship: 0, row: 0, col: 0, dir: 'h' }), { ok: true })
  assert.deepEqual(game.move(0, { type: 'place', ship: 1, row: 0, col: 1, dir: 'h' }), { refused: 'That ship does not fit there.' })
  const seen = game.view(1)
  assert.equal(seen.mine.length, 0)
  assert.equal(JSON.stringify(seen).includes('"cells"'), false)
  assert.equal(game.view(0).mine[0].cells.join(','), '0,1,2,3')
  assert.ok(game.replays())
})

test('a placed ship can rotate and slide, and a blocked turn is refused', () => {
  const game = startGame(rules, { players: 2, seed: 3 })
  assert.deepEqual(game.move(0, { type: 'place', ship: 0, row: 0, col: 0, dir: 'h' }), { ok: true })
  assert.deepEqual(game.move(0, { type: 'rotate', ship: 0 }), { ok: true })
  assert.equal(game.view(0).mine[0].cells.join(','), '0,8,16,24')
  assert.deepEqual(game.move(0, { type: 'shift', ship: 0, row: 1, col: 1, dir: 'h' }), { ok: true })
  assert.equal(game.view(0).mine[0].cells.join(','), '9,10,11,12')
  assert.deepEqual(game.move(0, { type: 'place', ship: 3, row: 2, col: 1, dir: 'h' }), { ok: true })
  assert.deepEqual(game.move(0, { type: 'rotate', ship: 0 }), { refused: 'That ship does not fit there.' })
  assert.equal(game.view(0).mine[0].cells.join(','), '9,10,11,12')
  assert.ok(game.replays())
})

test('a miss passes the turn, a hit keeps it, and a sunk ship is marked', () => {
  const game = startGame(rules, { players: 2, seed: 4 })
  readyBoth(game)
  const first = game.view(null).next
  assert.ok(first === 0 || first === 1)
  const second = first === 0 ? 1 : 0
  assert.deepEqual(game.move(first, { type: 'fire', cell: 7 }), { ok: true })
  assert.equal(game.view(first).last?.result, 'miss')
  assert.equal(game.view(null).next, second)
  assert.deepEqual(game.move(first, { type: 'fire', cell: 6 }), { refused: 'Not your turn.' })
  const cruiser = 2 * SIZE
  assert.deepEqual(game.move(second, { type: 'fire', cell: cruiser }), { ok: true })
  assert.equal(game.view(second).shots[cruiser], 'hit')
  assert.equal(game.view(null).next, second)
  assert.deepEqual(game.move(second, { type: 'fire', cell: cruiser + 1 }), { ok: true })
  assert.deepEqual(game.move(second, { type: 'fire', cell: cruiser + 2 }), { ok: true })
  assert.equal(game.view(second).last?.result, 'sunk')
  assert.deepEqual(game.view(second).sunk, [3])
  assert.equal(game.view(second).shots[cruiser], 'sunk')
  assert.equal(game.view(first).mine.find((ship) => ship.cells[0] === cruiser)?.sunk, true)
  assert.ok(game.replays())
})

test('sinking the last ship wins, and a watcher never sees an unsunk ship', () => {
  const game = startGame(rules, { players: 2, seed: 5 })
  readyBoth(game)
  const first = game.turn[0]
  const targetCells = FLEET.flatMap((length, ship) => Array.from({ length }, (_, i) => ship * 2 * SIZE + i))
  for (const cell of targetCells) {
    if (game.over) break
    if (!game.turn.includes(first)) {
      const other = first === 0 ? 1 : 0
      const open = game.view(other).shots.findIndex((shot) => shot === null)
      assert.deepEqual(game.move(other, { type: 'fire', cell: open }), { ok: true })
    }
    if (game.turn.includes(first)) assert.deepEqual(game.move(first, { type: 'fire', cell }), { ok: true })
  }
  assert.deepEqual(game.over, { winners: [first] })
  const watch = JSON.stringify(game.view(null))
  assert.equal(watch.includes('"mine":[{'), false)
  assert.ok(game.replays())
})

test('placement moves finish a fleet, and a hit is followed around until it sinks', () => {
  const game = startGame(rules, { players: 2, seed: 3 })
  assert.deepEqual(game.move(0, { type: 'place', ship: 0, row: 0, col: 0, dir: 'h' }), { ok: true })
  const placing = game.moves(0)
  assert.equal(placing.some((move) => move.type === 'shift' || move.type === 'lift' || move.type === 'rotate'), false)
  assert.equal(placing.some((move) => move.type === 'place'), true)
  FLEET.forEach((_, ship) => {
    if (ship === 0) return
    assert.deepEqual(game.move(0, { type: 'place', ship, row: ship * 2, col: 0, dir: 'h' }), { ok: true })
  })
  assert.deepEqual(game.moves(0), [{ type: 'ready' }])
  assert.deepEqual(game.move(0, { type: 'ready' }), { ok: true })
  placeFleet(game, 1)
  const first = game.view(null).next
  assert.ok(first === 0 || first === 1)
  const second = first === 0 ? 1 : 0
  const boat = 3 * 2 * SIZE
  if (game.turn[0] !== first) throw new Error('starter')
  assert.deepEqual(game.move(first, { type: 'fire', cell: boat }), { ok: true })
  const aroundBoat = game.moves(first).map((move) => move.type === 'fire' ? move.cell : -1)
  assert.deepEqual(aroundBoat, [boat - SIZE, boat + 1, boat + SIZE].filter((cell) => cell >= 0 && cell < SIZE * SIZE))
  assert.deepEqual(game.move(first, { type: 'fire', cell: 2 * SIZE }), { ok: true })
  assert.deepEqual(game.move(first, { type: 'fire', cell: 2 * SIZE + 1 }), { ok: true })
  assert.deepEqual(game.moves(first), [{ type: 'fire', cell: 2 * SIZE + 2 }])
  assert.deepEqual(game.move(first, { type: 'fire', cell: 2 * SIZE + 2 }), { ok: true })
  assert.equal(game.view(first).last?.result, 'sunk')
  const aroundBoatAgain = game.moves(first).map((move) => move.type === 'fire' ? move.cell : -1)
  assert.deepEqual(aroundBoatAgain, [boat - SIZE, boat + 1, boat + SIZE])
  assert.deepEqual(game.move(first, { type: 'fire', cell: boat + 1 }), { ok: true })
  assert.equal(game.view(first).last?.result, 'sunk')
  assert.ok(game.replays())
  void second
})

test('random games finish and replay the same', () => {
  assert.deepEqual(fuzz(rules, { games: 80, players: 2 }).problems, [])
})
