import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fuzz, startGame } from '@kampuse/games-kit/testing'
import rules, { COLS, ROWS } from './rules'

function fresh(seed = 7) {
  const game = startGame(rules, { players: 2, seed })
  const first = game.turn[0]
  return { game, first, second: 1 - first }
}

test('gravity drops discs to the lowest empty row in the column', () => {
  const { game, first, second } = fresh()
  assert.deepEqual(game.move(first, { col: 3 }), { ok: true })
  assert.deepEqual(game.move(second, { col: 3 }), { ok: true })
  assert.deepEqual(game.move(first, { col: 3 }), { ok: true })

  const cells = game.view(null).cells
  assert.equal(cells[(ROWS - 1) * COLS + 3], first)
  assert.equal(cells[(ROWS - 2) * COLS + 3], second)
  assert.equal(cells[(ROWS - 3) * COLS + 3], first)
  assert.equal(cells[(ROWS - 4) * COLS + 3], null)
})

test('horizontal four in a row wins', () => {
  const { game, first, second } = fresh()
  const plays: [number, number][] = [
    [first, 0], [second, 0],
    [first, 1], [second, 1],
    [first, 2], [second, 2],
    [first, 3],
  ]
  for (const [side, col] of plays) assert.deepEqual(game.move(side, { col }), { ok: true })
  assert.deepEqual(game.over, { winners: [first] })
  assert.deepEqual(game.turn, [])
  assert.deepEqual(game.view(second).winLine, [35, 36, 37, 38])
  assert.ok(game.replays())
})

test('vertical four in a row wins', () => {
  const { game, first, second } = fresh()
  const plays: [number, number][] = [
    [first, 2], [second, 3],
    [first, 2], [second, 3],
    [first, 2], [second, 3],
    [first, 2],
  ]
  for (const [side, col] of plays) assert.deepEqual(game.move(side, { col }), { ok: true })
  assert.deepEqual(game.over, { winners: [first] })
  assert.deepEqual(game.view(first).winLine, [16, 23, 30, 37])
})

test('diagonal down-right (\\) four in a row wins', () => {
  const { game, first, second } = fresh()
  // Build target cells for `first` at (2,0), (3,1), (4,2), (5,3)
  const plays: [number, number][] = [
    [first, 3], [second, 2], // (5,3)=F, (5,2)=S
    [first, 2], [second, 1], // (4,2)=F, (5,1)=S
    [first, 1], [second, 0], // (4,1)=F, (5,0)=S
    [first, 1], [second, 0], // (3,1)=F, (4,0)=S
    [first, 0], [second, 6], // (3,0)=F, (5,6)=S
    [first, 0],              // (2,0)=F -> win!
  ]
  for (const [side, col] of plays) assert.deepEqual(game.move(side, { col }), { ok: true })
  assert.deepEqual(game.over, { winners: [first] })
  assert.deepEqual(game.view(first).winLine, [14, 22, 30, 38])
})

test('diagonal down-left (/) four in a row wins', () => {
  const { game, first, second } = fresh()
  // Build target cells for `first` at (5,0), (4,1), (3,2), (2,3)
  const plays: [number, number][] = [
    [first, 0], [second, 1], // (5,0)=F, (5,1)=S
    [first, 1], [second, 2], // (4,1)=F, (5,2)=S
    [first, 2], [second, 3], // (4,2)=F, (5,3)=S
    [first, 2], [second, 3], // (3,2)=F, (4,3)=S
    [first, 3], [second, 6], // (3,3)=F, (5,6)=S
    [first, 3],              // (2,3)=F -> win!
  ]
  for (const [side, col] of plays) assert.deepEqual(game.move(side, { col }), { ok: true })
  assert.deepEqual(game.over, { winners: [first] })
  assert.deepEqual(game.view(first).winLine, [17, 23, 29, 35])
})

test('full column and invalid moves are refused without changing state', () => {
  const { game, first, second } = fresh()
  for (let i = 0; i < ROWS; i++) {
    const side = i % 2 === 0 ? first : second
    assert.deepEqual(game.move(side, { col: 0 }), { ok: true })
  }
  assert.deepEqual(game.move(first, { col: 0 }), { refused: 'That column is full.' })
  assert.deepEqual(game.move(first, { col: -1 }), { refused: 'Pick a column.' })
  assert.deepEqual(game.move(first, { col: 7 }), { refused: 'Pick a column.' })
  assert.deepEqual(game.move(first, { col: 1.5 }), { refused: 'Pick a column.' })
  assert.deepEqual(game.move(first, 'zero' as never), { refused: 'Pick a column.' })
  assert.deepEqual(game.move(second, { col: 1 }), { refused: 'Not your turn.' })
  assert.equal(game.steps.length, 7)
})

test('full board with no four in a row is a draw', () => {
  const { game, first, second } = fresh()
  // Columns 0,1,3,4,6: F,S,F,S,F,S from bottom; Columns 2,5: S,F,S,F,S,F from bottom
  for (let i = 0; i < 3; i++) {
    assert.deepEqual(game.move(first, { col: 0 }), { ok: true })
    assert.deepEqual(game.move(second, { col: 2 }), { ok: true })
    assert.deepEqual(game.move(first, { col: 2 }), { ok: true })
    assert.deepEqual(game.move(second, { col: 0 }), { ok: true })
  }
  for (let i = 0; i < 3; i++) {
    assert.deepEqual(game.move(first, { col: 1 }), { ok: true })
    assert.deepEqual(game.move(second, { col: 5 }), { ok: true })
    assert.deepEqual(game.move(first, { col: 5 }), { ok: true })
    assert.deepEqual(game.move(second, { col: 1 }), { ok: true })
  }
  for (const col of [3, 4, 6]) {
    for (let i = 0; i < 3; i++) {
      assert.deepEqual(game.move(first, { col }), { ok: true })
      assert.deepEqual(game.move(second, { col }), { ok: true })
    }
  }
  assert.deepEqual(game.over, { winners: [] })
  assert.equal(game.view(null).winLine, null)
})

test('timeout drops a disc in an open column and passes turn', () => {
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

test('500 random games all end with no problems', () => {
  const report = fuzz(rules, { games: 500, players: 2 })
  assert.deepEqual(report.problems, [])
  assert.equal(report.ended, 500)
})
