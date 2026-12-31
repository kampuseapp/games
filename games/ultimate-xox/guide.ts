import { defineGuide } from '@kampuse/games-kit/guide'
import rules, { type Claim, type State } from './rules'

/** The boards drawn as they look: X is side 0, O side 1; three rows of three to a board. */
function game(boards: Record<number, string>, claims: Record<number, Claim> = {}, on: number | null = null): State {
  const cells = Array.from({ length: 9 }, (_, b) => [...(boards[b] ?? '.........')].map((c) => (c === 'X' ? 0 : c === 'O' ? 1 : null))).flat()
  return { cells, boards: Array.from({ length: 9 }, (_, b) => claims[b] ?? null), next: 0, on, last: null, line: null, late: null, winners: null }
}
const at = (board: number, cell: number) => ({ tap: `[data-at="${board}-${cell}"]` })
const WON = 'XXXO.O...'
const LOST = 'X.XOOO...'

export default defineGuide(rules, [
  { state: game({ 0: '....O....', 4: 'X........' }, {}, 4), play: [at(4, 2), { side: 1, move: { board: 2, cell: 6 } }, at(6, 4)] },
  { state: game({ 4: 'X...X.O..', 2: '....O....', 8: 'O........' }, {}, 4), play: [at(4, 8), { wait: 500 }] },
  { state: game({ 0: WON, 4: WON, 8: 'XX..O.O..', 2: LOST, 3: 'O........' }, { 0: 0, 4: 0, 2: 1 }, 8), play: [at(8, 2), { wait: 700 }] },
  { state: game({ 0: WON, 5: 'O........', 7: '....X....' }, { 0: 0 }, null), play: [{ wait: 500 }, at(7, 3)] },
])
