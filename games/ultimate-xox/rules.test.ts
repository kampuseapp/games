// Ultimate XOX rules, tested without a browser: `npm test`.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fuzz, startGame } from '@kampuse/games-kit/testing'
import rules, { type Move } from './rules'

function fresh(seed = 7) {
  const game = startGame(rules, { players: 2, seed })
  const first = game.turn[0]
  return { game, first, second: 1 - first }
}

function play(game: ReturnType<typeof startGame<unknown, Move, unknown>>, side: number, board: number, cell: number) {
  assert.deepEqual(game.move(side, { board, cell }), { ok: true })
}

test('the first move may be on any board, then that square names the next board', () => {
  const { game, first, second } = fresh()
  assert.equal(game.view(null).forced, null)
  play(game, first, 0, 4)
  assert.equal(game.view(null).forced, 4)
  assert.deepEqual(game.move(second, { board: 0, cell: 0 }), { refused: 'Play in the highlighted board.' })
  play(game, second, 4, 1)
  assert.equal(game.view(second).forced, 1)
  assert.ok(game.replays())
})

test('three in a row takes a small board', () => {
  const { game, first, second } = fresh()
  // First keeps returning to board 0 and marks 1, 4, 7.
  play(game, first, 0, 1)
  play(game, second, 1, 0)
  play(game, first, 0, 4)
  play(game, second, 4, 0)
  play(game, first, 0, 7)
  const view = game.view(null)
  assert.equal(view.boards[0], first)
  assert.deepEqual(view.boardLines[0], [1, 4, 7])
  assert.equal(view.forced, 7)
  assert.equal(game.over, null)
})

test('being sent to a closed board frees the next player', () => {
  const { game, first, second } = fresh()
  play(game, first, 0, 1)
  play(game, second, 1, 0)
  play(game, first, 0, 4)
  play(game, second, 4, 0)
  play(game, first, 0, 7)
  play(game, second, 7, 0)
  // Second is sent to board 0, which is already won, so any open board is allowed.
  assert.equal(game.view(null).forced, null)
  play(game, first, 3, 2)
  assert.equal(game.view(first).last?.board, 3)
})

test('three small boards in a row win the game', () => {
  const { game, first, second } = fresh()
  const seq: [number, number, number][] = [
    [first, 0, 1], [second, 1, 0], [first, 0, 4], [second, 4, 0], [first, 0, 7],
    [second, 7, 1], [first, 1, 2], [second, 2, 1], [first, 1, 5], [second, 5, 1], [first, 1, 8],
    [second, 8, 2], [first, 2, 6], [second, 6, 2], [first, 2, 7], [second, 7, 2], [first, 2, 8],
  ]
  for (const [side, board, cell] of seq) play(game, side, board, cell)
  assert.deepEqual(game.over, { winners: [first] })
  assert.deepEqual(game.view(null).metaLine, [0, 1, 2])
  assert.deepEqual(game.turn, [])
  assert.ok(game.replays())
})

test('bad moves are refused, and nothing changes', () => {
  const { game, first, second } = fresh()
  play(game, first, 2, 2)
  assert.deepEqual(game.move(second, { board: 2, cell: 2 }), { refused: 'That square is taken.' })
  assert.deepEqual(game.move(second, { board: 9, cell: 0 }), { refused: 'Pick a square.' })
  assert.deepEqual(game.move(second, { board: 2, cell: 1.5 }), { refused: 'Pick a square.' })
  assert.deepEqual(game.move(second, 'corner' as never), { refused: 'Pick a square.' })
  assert.deepEqual(game.move(first, { board: 2, cell: 1 }), { refused: 'Not your turn.' })
  assert.equal(game.steps.length, 2)
})

test('a closed board cannot be played', () => {
  const { game, first, second } = fresh()
  play(game, first, 0, 1)
  play(game, second, 1, 0)
  play(game, first, 0, 4)
  play(game, second, 4, 0)
  play(game, first, 0, 7)
  play(game, second, 7, 0)
  assert.deepEqual(game.move(first, { board: 0, cell: 0 }), { refused: 'That board is closed.' })
})

test('running out of time plays a legal square', () => {
  const { game, first } = fresh()
  game.timeout(first)
  assert.equal(game.view(null).cells.filter((c) => c !== null).length, 1)
  assert.ok(!game.turn.includes(first))
})

test('leaving gives the game to the other side', () => {
  const { game, first, second } = fresh()
  game.leave(first)
  assert.deepEqual(game.over, { winners: [second] })
})

test('no warnings from the checks', () => {
  const { game, first, second } = fresh()
  play(game, first, 4, 4)
  play(game, second, 4, 0)
  assert.deepEqual(game.notes, [])
})

test('400 random games all end, with no problems', () => {
  const report = fuzz(rules, { games: 400, players: 2 })
  assert.deepEqual(report.problems, [])
  assert.equal(report.ended, 400)
})
