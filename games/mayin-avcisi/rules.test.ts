import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fuzz, startGame } from '@kampuse/games-kit/testing'
import rules from './rules'

function fresh(seed = 7) {
  const game = startGame(rules, { players: 2, seed })
  const first = game.turn[0]
  return { game, first, second: 1 - first }
}

test('view hides unrevealed mines and starts with 9 mines remaining', () => {
  const { game, first, second } = fresh(11)
  const v0 = game.view(first)
  const v1 = game.view(second)
  const vSpec = game.view(null)

  assert.equal(v0.cells.length, 49)
  assert.ok(v0.cells.every((c) => c === null))
  assert.deepEqual(v0, v1)
  assert.deepEqual(v0, vSpec)
  assert.equal(v0.minesRemaining, 9)
  assert.deepEqual(v0.lives, [3, 3])
  assert.deepEqual(v0.scores, [0, 0])
  assert.equal(v0.lastCell, null)
})

test('safe flood-fill reveals connected 0-adjacent cells and scores newlyRevealedCount', () => {
  // Probe a seed to find a 0-adjacent cell by playing on a fresh game or using a deterministic seed.
  // With seed=7, let's test multiple cells until we observe a flood-fill (score > 1) and verify
  // that every revealed cell is a number 0..8 and score equals revealed safe count.
  let foundFlood = false
  for (let seed = 1; seed <= 20 && !foundFlood; seed++) {
    for (let cell = 0; cell < 49 && !foundFlood; cell++) {
      const { game, first } = fresh(seed)
      const res = game.move(first, { cell })
      assert.deepEqual(res, { ok: true })
      const view = game.view(null)
      if (view.cells[cell] === 0) {
        const revealedSafe = view.cells.filter((c) => typeof c === 'number').length
        assert.ok(revealedSafe > 1, '0-adjacent cell should flood-fill neighbors')
        assert.equal(view.scores[first], revealedSafe)
        assert.equal(view.lastCell, cell)
        foundFlood = true
      }
    }
  }
  assert.ok(foundFlood, 'should find a 0-adjacent safe cell to verify flood-fill')
})

test('hitting 3 mines eliminates player and other side wins immediately', () => {
  // Discover mine indices by probing cells on copies of seed=7
  const mines: number[] = []
  const safes: number[] = []
  for (let cell = 0; cell < 49; cell++) {
    const { game, first } = fresh(7)
    game.move(first, { cell })
    if (game.view(null).cells[cell] === 'mine') mines.push(cell)
    else safes.push(cell)
  }
  assert.equal(mines.length, 9)
  assert.equal(safes.length, 40)

  const { game, first, second } = fresh(7)
  // First hits mine 0 -> 2 lives left
  assert.deepEqual(game.move(first, { cell: mines[0] }), { ok: true })
  assert.equal(game.view(null).lives[first], 2)
  assert.equal(game.view(null).minesRemaining, 8)
  assert.equal(game.over, null)

  // Second hits a safe cell (pick one that won't clear all 40; or hit a mine)
  assert.deepEqual(game.move(second, { cell: mines[1] }), { ok: true })
  assert.equal(game.view(null).lives[second], 2)

  // First hits mine 2 -> 1 life left
  assert.deepEqual(game.move(first, { cell: mines[2] }), { ok: true })
  assert.equal(game.view(null).lives[first], 1)
  assert.equal(game.over, null)

  // Second hits mine 3
  assert.deepEqual(game.move(second, { cell: mines[3] }), { ok: true })

  // First hits mine 4 -> 0 lives left -> second wins immediately
  assert.deepEqual(game.move(first, { cell: mines[4] }), { ok: true })
  assert.equal(game.view(null).lives[first], 0)
  assert.deepEqual(game.over, { winners: [second] })
  assert.deepEqual(game.turn, [])
  assert.ok(game.replays())
})

test('clearing all 40 safe cells ends game by highest score', () => {
  const safes: number[] = []
  for (let cell = 0; cell < 49; cell++) {
    const { game, first } = fresh(13)
    game.move(first, { cell })
    if (game.view(null).cells[cell] !== 'mine') safes.push(cell)
  }
  assert.equal(safes.length, 40)

  const { game } = fresh(13)
  for (const cell of safes) {
    if (game.over) break
    const side = game.turn[0]
    if (game.view(null).cells[cell] !== null) continue
    assert.deepEqual(game.move(side, { cell }), { ok: true })
  }

  assert.ok(game.over !== null, 'game should be over once all 40 safe cells are revealed')
  const view = game.view(null)
  assert.equal(view.scores[0] + view.scores[1], 40)
  const expected =
    view.scores[0] > view.scores[1] ? [0] : view.scores[1] > view.scores[0] ? [1] : []
  assert.deepEqual(game.over, { winners: expected })
  assert.deepEqual(game.turn, [])
})

test('invalid and already revealed cells are refused', () => {
  const { game, first, second } = fresh(7)
  assert.deepEqual(game.move(first, { cell: -1 }), { refused: 'Pick a cell.' })
  assert.deepEqual(game.move(first, { cell: 49 }), { refused: 'Pick a cell.' })
  assert.deepEqual(game.move(first, { cell: 2.5 }), { refused: 'Pick a cell.' })
  assert.deepEqual(game.move(first, 'bad' as never), { refused: 'Pick a cell.' })
  assert.deepEqual(game.move(second, { cell: 0 }), { refused: 'Not your turn.' })

  assert.deepEqual(game.move(first, { cell: 0 }), { ok: true })
  assert.deepEqual(game.move(second, { cell: 0 }), { refused: 'That cell is already revealed.' })
})

test('timeout reveals an unrevealed cell and advances turn', () => {
  const { game, first } = fresh(7)
  game.timeout(first)
  const revealedCount = game.view(null).cells.filter((c) => c !== null).length
  assert.ok(revealedCount >= 1)
  assert.ok(!game.turn.includes(first))
})

test('leave ends the game with the other side winning', () => {
  const { game, first, second } = fresh(7)
  game.leave(first)
  assert.deepEqual(game.over, { winners: [second] })
})

test('no warnings from the checks', () => {
  const { game, first, second } = fresh(7)
  game.move(first, { cell: 0 })
  if (!game.over) {
    const nextCell = game.view(null).cells.findIndex((c) => c === null)
    game.move(second, { cell: nextCell })
  }
  assert.deepEqual(game.notes, [])
})

test('400 random games all end with no problems', () => {
  const report = fuzz(rules, { games: 400, players: 2 })
  assert.deepEqual(report.problems, [])
  assert.equal(report.ended, 400)
})
