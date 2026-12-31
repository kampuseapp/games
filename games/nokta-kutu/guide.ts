import { defineGuide } from '@kampuse/games-kit/guide'
import rules, { AROUND, LINES, type State } from './rules'

/** A sheet with these lines on it, by side: a box is whoever's who drew the most of it, here simply the first list's. */
function sheet(mine: number[], theirs: number[], owners: Record<number, number> = {}): State {
  const lines = Array.from({ length: LINES }, (_, i) => (mine.includes(i) ? 0 : theirs.includes(i) ? 1 : null))
  return { lines, boxes: AROUND.map((_, box) => owners[box] ?? null), next: 0, here: [true, true], last: null, again: false, late: null, winners: null }
}
const line = (n: number) => ({ tap: `[data-line="${n}"]` })
const all = Array.from({ length: LINES }, (_, i) => i)

export default defineGuide(rules, [
  { state: sheet([1, 27], [14]), play: [line(9), { side: 1, move: { line: 33 } }] },
  { state: sheet([5, 26, 14], [9, 21, 34]), play: [line(27), line(6)] },
  { state: sheet(all.filter((i) => i % 2 && i !== 37), all.filter((i) => i % 2 === 0), { 0: 0, 1: 1, 2: 1, 3: 0, 4: 0, 5: 0, 6: 1, 7: 1, 8: 0, 9: 1, 10: 0, 11: 0, 12: 0, 15: 1 }), play: [line(37), { wait: 500 }] },
])
