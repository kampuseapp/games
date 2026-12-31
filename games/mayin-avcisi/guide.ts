import { defineGuide } from '@kampuse/games-kit/guide'
import rules, { type State } from './rules'

const MINES = [3, 9, 20, 24, 30, 33, 36, 41, 46]
/** The field with these squares open: by nobody, by side 0 and by side 1. */
const field = (none: number[], mine: number[] = [], theirs: number[] = [], hits: [number, number] = [0, 0], mines = MINES): State => ({
  mines: Array.from({ length: 49 }, (_, i) => mines.includes(i)),
  by: Array.from({ length: 49 }, (_, i) => (none.includes(i) ? -1 : mine.includes(i) ? 0 : theirs.includes(i) ? 1 : null)),
  hits, next: 0, last: null, late: null, winners: null,
})
const PATCH = [14, 15, 16, 21, 22, 23, 28, 29]
const square = (n: number) => ({ tap: `[data-square="${n}"]` })
const SAFE = Array.from({ length: 49 }, (_, i) => i).filter((i) => !MINES.includes(i))

export default defineGuide(rules, [
  { state: field(PATCH), play: [square(8), { side: 1, move: { square: 17 } }] },
  { state: field(PATCH, [8], [17]), play: [{ wait: 400 }, square(10)] },
  { state: field([6], [], [10, 17], [0, 0], [3, 9, 24, 30, 33, 36, 39, 40, 46]), play: [square(13), { wait: 700 }] },
  { state: field(PATCH, SAFE.filter((i) => !PATCH.includes(i) && i % 3 && i !== 47), [...SAFE.filter((i) => !PATCH.includes(i) && i % 3 === 0 && i !== 47), 9, 24], [0, 2]), play: [square(47), { wait: 600 }] },
])
