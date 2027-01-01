import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fuzz, startGame } from '@kampuse/games-kit/testing'
import rules from './rules'

test('setup assigns 1 hidden impostor and hides role from other players and watcher', () => {
  const game = startGame(rules, { players: 4, seed: 7 })
  let impostorCount = 0
  for (let s = 0; s < 4; s++) {
    const v = game.view(s)
    if (v.myRole === 'impostor') impostorCount++
    assert.equal(v.impostor, null)
  }
  assert.equal(impostorCount, 1)
  assert.equal(game.view(null).myRole, null)
  assert.equal(game.view(null).impostor, null)
})

test('crewmates win by completing tasksGoal tasks', () => {
  const game = startGame(rules, { players: 3, seed: 7 })
  const imp = game.state.impostor
  const crew = [0, 1, 2].filter((s) => s !== imp)

  while (game.over === null && game.view(null).tasksDone < 5) {
    const s = game.turn[0]
    const moves = game.moves(s)
    if (s !== imp) {
      const taskMove = moves.find((m) => m.kind === 'task')
      if (taskMove) {
        assert.deepEqual(game.move(s, taskMove), { ok: true })
        continue
      }
    }
    const goMove = moves.find((m) => m.kind === 'go' && m.room !== 1) ?? moves[0]
    assert.deepEqual(game.move(s, goMove), { ok: true })
  }

  assert.deepEqual(game.over, { winners: crew })
  assert.equal(game.view(null).impostor, imp)
  assert.ok(game.replays())
})

test('meeting ejects voted player and ends game if impostor is ejected', () => {
  const game = startGame(rules, { players: 4, seed: 5 })
  const imp = game.state.impostor

  for (let i = 0; i < 2; i++) {
    const s = game.turn[0]
    game.move(s, { kind: 'go', room: 2 })
  }
  const caller = game.turn[0]
  assert.deepEqual(game.move(caller, { kind: 'report' }), { ok: true })
  assert.equal(game.view(null).phase, 'meeting')

  for (let i = 0; i < 4; i++) {
    const voter = game.turn[0]
    const target = voter === imp ? -1 : imp
    assert.deepEqual(game.move(voter, { kind: 'vote', target }), { ok: true })
  }

  assert.ok(game.over !== null)
  assert.ok(!game.over.winners.includes(imp))
  assert.ok(game.replays())
})

test('invalid moves are refused without changing state', () => {
  const game = startGame(rules, { players: 3, seed: 3 })
  const s = game.turn[0]
  const imp = game.state.impostor
  assert.deepEqual(game.move(s, { kind: 'go', room: 5 }), { refused: 'Choose an adjacent room.' })
  assert.deepEqual(game.move(s, { kind: 'task' }), { refused: 'No task available in this room.' })
  if (s !== imp) {
    assert.deepEqual(game.move(s, { kind: 'vent', room: 5 }), { refused: 'Only the saboteur can vent.' })
  }
})

test('saboteur can vent between connected vent rooms without exposing vent in public log', () => {
  const game = startGame(rules, { players: 3, seed: 7 })
  const imp = game.state.impostor
  while (game.turn[0] !== imp) {
    const s = game.turn[0]
    game.move(s, { kind: 'go', room: 0 })
  }
  assert.deepEqual(game.move(imp, { kind: 'go', room: 0 }), { ok: true })
  while (game.turn[0] !== imp) {
    const s = game.turn[0]
    const m = game.moves(s)[0]
    game.move(s, m)
  }
  assert.deepEqual(game.move(imp, { kind: 'vent', room: 5 }), { ok: true })
  assert.equal(game.view(null).positions[imp], 5)
  assert.ok(!game.view(null).eventLog.some((e) => e.startsWith('vented:')))
})

test('fog of war hides players in other rooms unless on Bridge cameras', () => {
  const game = startGame(rules, { players: 3, seed: 7 })
  // Move side 0 to Köprü (0) -> camerasActive is true, sees everyone
  assert.deepEqual(game.move(0, { kind: 'go', room: 0 }), { ok: true })
  assert.equal(game.view(0).camerasActive, true)
  assert.equal(game.view(0).positions[1], 1)

  // Side 1 is in Kafeterya (1) -> cannot see side 0 in Köprü (0)
  assert.equal(game.view(1).camerasActive, false)
  assert.equal(game.view(1).positions[0], null)
})

test('leaving ends game if impostor leaves', () => {
  const game = startGame(rules, { players: 3, seed: 9 })
  const imp = game.state.impostor
  game.leave(imp)
  assert.ok(game.over !== null)
  assert.ok(!game.over.winners.includes(imp))
})

test('300 random games for 3 and 4 players end cleanly', () => {
  const r3 = fuzz(rules, { games: 150, players: 3 })
  assert.deepEqual(r3.problems, [])
  assert.equal(r3.ended, 150)

  const r4 = fuzz(rules, { games: 150, players: 4 })
  assert.deepEqual(r4.problems, [])
  assert.equal(r4.ended, 150)
})
