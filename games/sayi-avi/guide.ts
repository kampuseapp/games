import { defineGuide } from '@kampuse/games-kit/guide'
import rules, { compare, type State } from './rules'

const THEIRS = '4712'
const MINE = '9305'
const game = (mine: string[], theirs: string[], over: Partial<State> = {}): State => ({
  secrets: [MINE, THEIRS],
  guesses: [mine.map((digits) => ({ digits, ...compare(THEIRS, digits) })), theirs.map((digits) => ({ digits, ...compare(MINE, digits) }))],
  began: 0, next: 0, found: false, late: null, winners: null, ...over,
})
const type = (digits: string) => [...[...digits].map((d) => ({ tap: `[data-key="${d}"]` })), { tap: '.go' }]

export default defineGuide(rules, [
  { state: game([], []), play: type('4170') },
  { state: game(['4170'], ['5312']), play: [{ wait: 1_600 }, { side: 0, move: { digits: '4815' } }, { wait: 900 }] },
  { state: game(['4170', '4815', '4701'], ['5312', '9350', '9318']), play: [{ wait: 300 }, { side: 0, move: { digits: '4712' } }, { side: 1, move: { digits: '9306' } }, { wait: 500 }] },
  { state: game(['4170', '4815'], ['5312', '9350', '9035'], { began: 1, found: false, next: 1 }), play: [{ side: 1, move: { digits: '9305' } }, { wait: 900 }, { side: 0, move: { digits: '4712' } }, { wait: 500 }] },
])
