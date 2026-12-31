import { defineGuide } from '@kampuse/games-kit/guide'
import rules, { type Bid, type State } from './rules'

const game = (mine: number[], theirs: number[], bid: Bid | null, round = 1): State => ({ dice: [mine, theirs], here: [true, true], next: 0, round, bid, shown: null, late: null, winners: null })
const face = (n: number) => ({ tap: `[data-face="${n}"]` })

export default defineGuide(rules, [
  { state: game([1, 4, 4, 5, 6], [2, 3, 4, 5, 5], null), play: [face(4), { tap: '.more' }, { tap: '.say' }] },
  { state: game([1, 4, 4, 5, 6], [2, 3, 4, 5, 5], { count: 2, face: 4, by: 1 }), play: [face(5), { tap: '.say' }, { side: 1, move: { count: 3, face: 5 } }] },
  { state: game([1, 4, 4, 5, 6], [2, 2, 3, 3, 5], { count: 5, face: 5, by: 1 }), play: [{ tap: '.liar' }, { wait: 2_200 }] },
  { state: game([1, 6], [3], { count: 3, face: 3, by: 1 }, 7), play: [{ tap: '.liar' }, { wait: 2_200 }] },
])
