import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fuzz, startGame } from '@kampuse/games-kit/testing'
import rules, { MAX_GUESSES, isValidGuess, scoreGuess } from './rules'

function fresh(seed = 7) {
  const game = startGame(rules, { players: 2, seed })
  const first = game.turn[0]
  return { game, first, second: 1 - first }
}

test('secrets are valid 4-digit distinct numbers and hidden from opponent and watcher', () => {
  const { game, first, second } = fresh(42)
  const vFirst = game.view(first)
  const vSecond = game.view(second)
  const vWatch = game.view(null)

  assert.ok(vFirst.mySecret && isValidGuess(vFirst.mySecret))
  assert.ok(vSecond.mySecret && isValidGuess(vSecond.mySecret))
  assert.equal(vFirst.secrets, null)
  assert.equal(vSecond.secrets, null)
  assert.equal(vWatch.mySecret, null)
  assert.equal(vWatch.secrets, null)
})

test('scoreGuess computes + and - accurately', () => {
  assert.deepEqual(scoreGuess('4821', '4821'), { plus: 4, minus: 0 })
  assert.deepEqual(scoreGuess('4821', '1284'), { plus: 0, minus: 4 })
  assert.deepEqual(scoreGuess('4821', '4290'), { plus: 1, minus: 1 })
  assert.deepEqual(scoreGuess('4821', '5679'), { plus: 0, minus: 0 })
})

test('guessing opponent secret gives +4 and wins immediately, revealing secrets', () => {
  const { game, first, second } = fresh(11)
  const target = game.view(second).mySecret!
  assert.deepEqual(game.move(first, { guess: target }), { ok: true })
  assert.deepEqual(game.over, { winners: [first] })
  assert.deepEqual(game.turn, [])
  const hist = game.view(null).history[first]
  assert.equal(hist.length, 1)
  assert.deepEqual(hist[0], { guess: target, plus: 4, minus: 0 })
  assert.ok(game.view(null).secrets !== null)
  assert.ok(game.replays())
})

test('invalid guess formats and wrong turn are refused without changing state', () => {
  const { game, first, second } = fresh(5)
  assert.deepEqual(game.move(second, { guess: '1234' }), { refused: 'Not your turn.' })
  assert.deepEqual(game.move(first, { guess: '0123' }), { refused: 'Invalid guess.' })
  assert.deepEqual(game.move(first, { guess: '1123' }), { refused: 'Invalid guess.' })
  assert.deepEqual(game.move(first, { guess: '123' }), { refused: 'Invalid guess.' })
  assert.deepEqual(game.move(first, { guess: '12ab' }), { refused: 'Invalid guess.' })
  assert.deepEqual(game.move(first, '1234' as never), { refused: 'Invalid guess.' })
  assert.equal(game.steps.length, 1)
})

test('draw after MAX_GUESSES per player without finding secret', () => {
  const { game, first, second } = fresh(99)
  const s1 = game.view(first).mySecret!
  const s2 = game.view(second).mySecret!
  const safeForFirst = s2.startsWith('1') ? '2345' : '1234'
  const safeForSecond = s1.startsWith('1') ? '2345' : '1234'
  // Ensure safe guesses don't accidentally equal the secret
  const g1 = safeForFirst === s2 ? '9876' : safeForFirst
  const g2 = safeForSecond === s1 ? '9876' : safeForSecond

  for (let i = 0; i < MAX_GUESSES; i++) {
    assert.deepEqual(game.move(first, { guess: g1 }), { ok: true })
    assert.deepEqual(game.move(second, { guess: g2 }), { ok: true })
  }
  assert.deepEqual(game.over, { winners: [] })
  assert.deepEqual(game.turn, [])
})

test('timeout makes a valid guess and advances turn', () => {
  const { game, first, second } = fresh(13)
  game.timeout(first)
  assert.equal(game.view(null).history[first].length, 1)
  assert.deepEqual(game.turn, [second])
})

test('leaving gives the game to the other side', () => {
  const { game, first, second } = fresh(17)
  game.leave(first)
  assert.deepEqual(game.over, { winners: [second] })
})

test('250 random games all end with no problems', () => {
  const report = fuzz(rules, { games: 250, players: 2 })
  assert.deepEqual(report.problems, [])
  assert.equal(report.ended, 250)
})
