import { defineGuide } from '@kampuse/games-kit/guide'
import rules, { type State } from './rules'

const MINE = [[1, 2, 3, 4], [14, 21, 28], [16, 17, 18], [34, 41], [44, 45]]
const THEIRS = [[8, 15, 22, 29], [3, 4, 5], [32, 33, 34], [18, 19], [46, 47]]
const game = (mine: number[], theirs: number[]): State => ({ ships: [MINE, THEIRS], shots: [mine, theirs], next: 0, last: null, late: null, winners: null })
const at = (n: number) => ({ tap: `[data-at="${n}"]` })

export default defineGuide(rules, [
  { state: game([24], [37]), play: [at(10), { side: 1, move: { at: 26 } }] },
  { state: game([24, 10], [37, 26]), play: [at(15), at(22)] },
  { state: game([24, 10, 15, 22], [37, 26]), play: [at(8), at(29), { wait: 500 }] },
  { state: game([24, 10, 15, 22, 8, 29, 3, 4, 5, 32, 33, 34, 18, 19, 47], [37, 26, 2, 3, 14, 16]), play: [at(46), { wait: 700 }] },
])
