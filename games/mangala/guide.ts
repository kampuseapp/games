import { defineGuide } from '@kampuse/games-kit/guide'
import rules, { type State } from './rules'

const board = (...pits: number[]): State => ({ pits, next: 0, last: null, winners: null, late: null })

export default defineGuide(rules, [
  { state: board(4, 4, 4, 4, 4, 4, 0, 4, 4, 4, 4, 4, 4, 0), play: [{ tap: '[data-pit="1"]' }, { wait: 300 }] },
  { state: board(4, 4, 5, 4, 4, 4, 1, 4, 3, 4, 4, 4, 5, 2), play: [{ tap: '[data-pit="2"]' }, { wait: 500 }] },
  { state: board(3, 2, 4, 0, 5, 4, 6, 4, 3, 5, 2, 0, 4, 6), play: [{ tap: '[data-pit="4"]' }, { wait: 700 }] },
  { state: board(1, 0, 4, 3, 2, 4, 9, 3, 1, 4, 2, 5, 0, 10), play: [{ tap: '[data-pit="0"]' }, { wait: 300 }] },
  { state: board(0, 0, 0, 0, 0, 1, 20, 2, 0, 1, 0, 3, 0, 21), play: [{ tap: '[data-pit="5"]' }, { wait: 500 }] },
])
