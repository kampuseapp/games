import { defineGuide } from '@kampuse/games-kit/guide'
import rules, { INITIAL_WALLS, type State } from './rules'

const base = (overrides: Partial<State>): State => ({
  pos: [{ r: 6, c: 3 }, { r: 0, c: 3 }],
  wallsLeft: [INITIAL_WALLS, INITIAL_WALLS],
  walls: [],
  next: 0,
  winners: null,
  ...overrides,
})

export default defineGuide(rules, [
  {
    state: base({}),
    play: [
      { tap: '[data-cell="5,3"]' },
      { side: 1, move: { kind: 'step', r: 1, c: 3 } },
      { tap: '[data-cell="4,3"]' },
    ],
  },
  {
    state: base({ pos: [{ r: 4, c: 3 }, { r: 1, c: 3 }] }),
    play: [
      { tap: '[data-mode="h"]' },
      { tap: '[data-inter="1,3"]' },
    ],
  },
  {
    state: base({ pos: [{ r: 2, c: 3 }, { r: 1, c: 3 }] }),
    play: [
      { tap: '[data-cell="0,3"]' },
    ],
  },
])
