// Mangala's rules, tested without a browser: `npm test`.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fuzz, startGame } from '@kampuse/games-kit/testing'
import rules, { type State } from './rules'

function fresh(seed = 7) {
  const game = startGame(rules, { players: 2, seed })
  const first = game.turn[0] as 0 | 1
  return { game, first, second: (1 - first) as 0 | 1 }
}

const ctx = { players: 2, random: () => 0.5, now: 0 }

function pitFor(side: 0 | 1, offset: number): number {
  return side === 0 ? offset : 7 + offset
}

function treasuryFor(side: 0 | 1): number {
  return side === 0 ? 6 : 13
}

test('initial board has 4 stones in each playable pit and 0 in treasuries', () => {
  const { game } = fresh()
  assert.deepEqual(game.view(null).pits, [4, 4, 4, 4, 4, 4, 0, 4, 4, 4, 4, 4, 4, 0])
})

test('sowing >1 stones leaves 1 behind and lands in own treasury for an extra turn', () => {
  const { game, first } = fresh()
  // Pit at offset 3 has 4 stones: leaves 1 in offset 3, sows 4, 5, treasury (6 or 13).
  const pit = pitFor(first, 3)
  assert.deepEqual(game.move(first, { pit }), { ok: true })
  const pits = game.view(null).pits
  assert.equal(pits[pit], 1)
  assert.equal(pits[pit + 1], 5)
  assert.equal(pits[pit + 2], 5)
  assert.equal(pits[treasuryFor(first)], 1)
  assert.deepEqual(game.turn, [first])
  assert.equal(game.view(null).lastMove?.extraTurn, true)
})

test('sowing >1 stones skips opponent treasury', () => {
  // Construct a custom state via direct rules.move to test wrapping past opponent treasury.
  const state: State = {
    pits: [4, 4, 4, 4, 4, 10, 0, 4, 4, 4, 4, 4, 4, 0],
    next: 0,
    lastMove: null,
    winners: null,
  }
  const next = rules.move(state, 0, { pit: 5 }, ctx)
  assert.ok(!('refused' in next))
  const s = next as State
  // 1 left in pit 5; 9 stones distributed to: 6, 7, 8, 9, 10, 11, 12, (skip 13), 0, 1.
  assert.equal(s.pits[5], 1)
  assert.equal(s.pits[6], 1)
  assert.equal(s.pits[13], 0)
  assert.equal(s.pits[0], 5)
  assert.equal(s.pits[1], 5)
  assert.equal(s.lastMove?.last, 1)
})

test('sowing 1 stone moves it to the next pit', () => {
  const state: State = {
    pits: [0, 1, 0, 0, 0, 1, 10, 4, 4, 4, 4, 4, 4, 10],
    next: 0,
    lastMove: null,
    winners: null,
  }
  const next = rules.move(state, 0, { pit: 1 }, ctx)
  assert.ok(!('refused' in next))
  const s = next as State
  // Pit 1 had 1 stone -> moves to pit 2. Opposite pit 10 has 4 stones -> captures 1 + 4 = 5!
  assert.equal(s.pits[1], 0)
  assert.equal(s.pits[2], 0)
  assert.equal(s.pits[10], 0)
  assert.equal(s.pits[6], 15)
  assert.equal(s.lastMove?.captured, 5)
})

test('even-capture on opponent pit collects all stones in that pit', () => {
  const state: State = {
    pits: [4, 4, 4, 4, 4, 4, 0, 3, 4, 4, 4, 4, 4, 0],
    next: 0,
    lastMove: null,
    winners: null,
  }
  // Side 0 sows pit 5 (4 stones): leaves 1 in 5, sows 6, 7 (3->4 even!), 8 (4->5). Last is 8 (odd, no capture).
  // Instead sow pit 4 (4 stones): leaves 1 in 4, sows 5, 6, 7 (3->4 even!). Last is 7!
  const next = rules.move(state, 0, { pit: 4 }, ctx)
  assert.ok(!('refused' in next))
  const s = next as State
  // Pit 6 got +1 from sowing, plus 4 captured from pit 7 = 5.
  assert.equal(s.pits[7], 0)
  assert.equal(s.pits[6], 5)
  assert.equal(s.lastMove?.captured, 4)
  assert.equal(s.next, 1)
})

test('empty-own-pit capture does not trigger when opposite pit is empty', () => {
  const state: State = {
    pits: [0, 1, 0, 0, 0, 1, 20, 4, 4, 4, 0, 4, 4, 6],
    next: 0,
    lastMove: null,
    winners: null,
  }
  // Pit 1 (1 stone) -> pit 2 (empty), opposite pit 10 is 0 -> no capture.
  const next = rules.move(state, 0, { pit: 1 }, ctx)
  assert.ok(!('refused' in next))
  const s = next as State
  assert.equal(s.pits[1], 0)
  assert.equal(s.pits[2], 1)
  assert.equal(s.pits[6], 20)
  assert.equal(s.lastMove?.captured, 0)
})

test('emptying own side sweeps all remaining opponent stones into own treasury', () => {
  const state: State = {
    pits: [0, 0, 0, 0, 0, 1, 20, 2, 2, 2, 2, 2, 2, 15],
    next: 0,
    lastMove: null,
    winners: null,
  }
  // Side 0 plays pit 5 (1 stone) -> moves to treasury 6 (21), side 0 is now empty!
  // Side 0 sweeps side 1's remaining 12 stones -> 21 + 12 = 33.
  const next = rules.move(state, 0, { pit: 5 }, ctx)
  assert.ok(!('refused' in next))
  const s = next as State
  assert.equal(s.pits[6], 33)
  assert.equal(s.pits[13], 15)
  assert.deepEqual(s.winners, [0])
  assert.deepEqual(s.pits.slice(7, 13), [0, 0, 0, 0, 0, 0])
})

test('24-24 tie at game end results in empty winners array', () => {
  const state: State = {
    pits: [0, 0, 0, 0, 0, 1, 20, 1, 1, 1, 0, 0, 0, 24],
    next: 0,
    lastMove: null,
    winners: null,
  }
  // Side 0 plays pit 5 -> 6 (21), sweeps 3 stones from side 1 -> 24 vs 24.
  const next = rules.move(state, 0, { pit: 5 }, ctx)
  assert.ok(!('refused' in next))
  const s = next as State
  assert.equal(s.pits[6], 24)
  assert.equal(s.pits[13], 24)
  assert.deepEqual(s.winners, [])
})

test('bad moves are refused without mutating state', () => {
  const { game, first, second } = fresh()
  assert.deepEqual(game.move(second, { pit: pitFor(second, 0) }), { refused: 'Not your turn.' })
  assert.deepEqual(game.move(first, { pit: pitFor(second, 0) }), { refused: 'Pick your own pit.' })
  assert.deepEqual(game.move(first, { pit: treasuryFor(first) }), { refused: 'Pick your own pit.' })
  assert.deepEqual(game.move(first, { pit: 14 }), { refused: 'Pick a pit.' })
  assert.deepEqual(game.move(first, 'bad' as never), { refused: 'Pick a pit.' })

  // Empty a pit (pit 5 with 4 stones -> leaves 1, wait: use pit 0? No, pit with 1 stone becomes 0).
  // Actually let's test empty pit using a move that empties pit 3? No, pit 3 leaves 1.
  // Use rules.move on a state with an empty pit:
  const state: State = {
    pits: [0, 4, 4, 4, 4, 4, 0, 4, 4, 4, 4, 4, 4, 0],
    next: 0,
    lastMove: null,
    winners: null,
  }
  assert.deepEqual(rules.move(state, 0, { pit: 0 }, ctx), { refused: 'That pit is empty.' })
  assert.equal(game.steps.length, 1)
})

test('timeout plays a legal pit and leave awards the win to the other side', () => {
  const { game, first, second } = fresh()
  game.timeout(first)
  const total = game.view(null).pits.reduce((a, b) => a + b, 0)
  assert.equal(total, 48)

  game.leave(first)
  assert.deepEqual(game.over, { winners: [second] })
})

test('400 random games all end with no problems', () => {
  const report = fuzz(rules, { games: 400, players: 2 })
  assert.deepEqual(report.problems, [])
  assert.equal(report.ended, 400)
})
