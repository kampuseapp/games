import { defineGuide } from '@kampuse/games-kit/guide'
import rules, { type Cell, type State } from './rules'

/** A board from its rows as they look: O is side 0, X side 1. The top rows may be left out. */
function board(...rows: string[]): State {
  const text = rows.join('').padStart(42, '.')
  return { cells: [...text].map((c): Cell => (c === 'O' ? 0 : c === 'X' ? 1 : null)), next: 0, line: null, last: null, winners: null, late: null }
}
const column = (n: number) => `.columns button:nth-child(${n})`

export default defineGuide(rules, [
  { state: board('..X....', '..O.X..'), play: [{ tap: column(4) }, { side: 1, move: { col: 4 } }, { tap: column(4) }] },
  { state: board('...X...', '..OXX..', '.OOOX.X'), play: [{ tap: column(1) }] },
  { state: board('..O....', '.OXXX..'), play: [{ tap: column(6) }] },
])
