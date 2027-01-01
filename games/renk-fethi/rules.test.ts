import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fuzz, startGame } from '@kampuse/games-kit/testing'
import rules, { CELLS, COLORS, MAX_TURNS, SIZE } from './rules'

const CORNERS = [7 * SIZE + 0, 0 * SIZE + 7, 0 * SIZE + 0, 7 * SIZE + 7]

test('starting corners and colors are distinct for 2, 3, and 4 players', () => {
  for (const players of [2, 3, 4]) {
    const game = startGame(rules, { players, seed: 10 + players })
    const v = game.view(0)
    assert.equal(v.board.length, CELLS)
    assert.equal(v.owner.length, CELLS)
    assert.equal(v.playerColor.length, players)

    const seenColors = new Set<number>()
    for (let s = 0; s < players; s++) {
      const corner = CORNERS[s]
      assert.equal(v.owner[corner], s)
      assert.equal(v.board[corner], v.playerColor[s])
      assert.ok(!seenColors.has(v.playerColor[s]))
      seenColors.add(v.playerColor[s])
    }
    assert.equal(v.owner.filter((o) => o === -1).length, CELLS - players)
  }
})

test('refuses active colors and invalid moves without changing state', () => {
  const game = startGame(rules, { players: 2, seed: 7 })
  const side = game.turn[0]
  const other = 1 - side
  const v = game.view(side)

  assert.deepEqual(game.move(side, { color: v.playerColor[side] }), { refused: 'That color is already taken.' })
  assert.deepEqual(game.move(side, { color: v.playerColor[other] }), { refused: 'That color is already taken.' })
  assert.deepEqual(game.move(side, { color: -1 }), { refused: 'Pick a color.' })
  assert.deepEqual(game.move(side, { color: COLORS }), { refused: 'Pick a color.' })
  assert.deepEqual(game.move(side, 'red' as never), { refused: 'Pick a color.' })
  assert.deepEqual(game.move(other, { color: 0 }), { refused: 'Not your turn.' })
  assert.equal(game.steps.length, 1)
})

test('flood-fill expands into connected neutral cells and not opponent cells', () => {
  const game = startGame(rules, { players: 2, seed: 3 })
  const side = game.turn[0]
  const other = 1 - side

  // Set up deterministic board inside state for flood-fill verification.
  const freeColor = [0, 1, 2, 3, 4, 5].find(
    (c) => c !== game.state.playerColor[side] && c !== game.state.playerColor[other],
  )!
  const corner = CORNERS[side] // (7,0) = 56
  // Make (6,0)=48, (5,0)=40, (5,1)=41 neutral with freeColor, and (6,1)=49 owned by other.
  game.state.board[48] = freeColor
  game.state.owner[48] = -1
  game.state.board[40] = freeColor
  game.state.owner[40] = -1
  game.state.board[41] = freeColor
  game.state.owner[41] = -1
  game.state.board[49] = freeColor
  game.state.owner[49] = other

  assert.deepEqual(game.move(side, { color: freeColor }), { ok: true })
  assert.equal(game.state.board[corner], freeColor)
  assert.equal(game.state.owner[48], side)
  assert.equal(game.state.owner[40], side)
  assert.equal(game.state.owner[41], side)
  assert.equal(game.state.owner[49], other)
})

test('game ends when all cells are owned and highest count wins', () => {
  const game = startGame(rules, { players: 2, seed: 5 })
  const s0 = game.turn[0]
  const s1 = 1 - s0
  const freeColor = [0, 1, 2, 3, 4, 5].find(
    (c) => c !== game.state.playerColor[s0] && c !== game.state.playerColor[s1],
  )!

  // Give s0 40 cells, s1 23 cells, and leave 1 neutral cell adjacent to s0's corner.
  for (let i = 0; i < CELLS; i++) {
    if (i < 40) game.state.owner[i] = s0
    else if (i < 63) game.state.owner[i] = s1
    else {
      game.state.owner[i] = -1
      game.state.board[i] = freeColor
    }
  }
  game.state.owner[55] = s0 // adjacent to 63

  assert.deepEqual(game.move(s0, { color: freeColor }), { ok: true })
  assert.deepEqual(game.over, { winners: [s0] })
  assert.deepEqual(game.turn, [])
})

test('game ends in a draw when tied at MAX_TURNS', () => {
  const game = startGame(rules, { players: 2, seed: 9 })
  const s0 = game.turn[0]
  const s1 = 1 - s0
  const freeColor = [0, 1, 2, 3, 4, 5].find(
    (c) => c !== game.state.playerColor[s0] && c !== game.state.playerColor[s1],
  )!

  // Give both sides 10 cells each, rest neutral (with different color), and set turnCount to MAX_TURNS - 1.
  for (let i = 0; i < CELLS; i++) {
    if (i < 10) game.state.owner[i] = s0
    else if (i >= 54) game.state.owner[i] = s1
    else {
      game.state.owner[i] = -1
      game.state.board[i] = (freeColor + 1) % COLORS
    }
  }
  game.state.turnCount = MAX_TURNS - 1

  assert.deepEqual(game.move(s0, { color: freeColor }), { ok: true })
  assert.deepEqual(game.over, { winners: [] })
  assert.deepEqual(game.turn, [])
})

test('timeout picks a legal color and advances turn', () => {
  const game = startGame(rules, { players: 2, seed: 11 })
  const first = game.turn[0]
  const oldColor = game.view(first).playerColor[first]
  game.timeout(first)
  const v = game.view(first)
  assert.notEqual(v.playerColor[first], oldColor)
  assert.equal(v.turnCount, 1)
  assert.deepEqual(game.turn, [1 - first])
  assert.deepEqual(game.notes, [])
  assert.ok(game.replays())
})

test('leave ends game in 2p and continues in 3p while releasing color', () => {
  const g2 = startGame(rules, { players: 2, seed: 12 })
  const first = g2.turn[0]
  g2.leave(first)
  assert.deepEqual(g2.over, { winners: [1 - first] })

  const g3 = startGame(rules, { players: 3, seed: 13 })
  const releasedColor = g3.view(0).playerColor[0]
  g3.leave(0)
  assert.equal(g3.over, null)
  assert.deepEqual(g3.turn, [1])
  assert.equal(g3.view(1).playerColor[0], -1)
  // Released color is now legal for side 1.
  assert.deepEqual(g3.move(1, { color: releasedColor }), { ok: true })
})

test('fuzz 2 players and 4 players', () => {
  const r2 = fuzz(rules, { games: 200, players: 2 })
  assert.deepEqual(r2.problems, [])
  assert.equal(r2.ended, 200)

  const r4 = fuzz(rules, { games: 200, players: 4 })
  assert.deepEqual(r4.problems, [])
  assert.equal(r4.ended, 200)
})
