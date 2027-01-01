import { defineGuide } from '@kampuse/games-kit/guide'
import rules, { CELLS, COLORS, SIZE, type State } from './rules'

function makeState(boardColor: number, p0Color: number, p1Color: number, patches: Record<number, number> = {}): State {
  const board = Array<number>(CELLS).fill(boardColor)
  const owner = Array<number>(CELLS).fill(-1)
  board[7 * SIZE + 0] = p0Color
  owner[7 * SIZE + 0] = 0
  board[0 * SIZE + 7] = p1Color
  owner[0 * SIZE + 7] = 1
  for (const [idx, color] of Object.entries(patches)) {
    board[Number(idx)] = color
  }
  return {
    board,
    owner,
    playerColor: [p0Color, p1Color],
    active: [true, true],
    next: 0,
    turnCount: 0,
    winners: null,
  }
}

const colorBtn = (c: number) => `[data-color="${c}"]`

export default defineGuide(rules, [
  {
    state: makeState(4, 0, 1, { 48: 2, 57: 3 }),
    play: [{ tap: colorBtn(2) }, { side: 1, move: { color: 3 } }],
  },
  {
    state: makeState(5, 0, 1, { 48: 2, 40: 2, 49: 2, 41: 2 }),
    play: [{ tap: colorBtn(2) }],
  },
  {
    state: makeState((0 + 4) % COLORS, 0, 1, { 48: 3, 57: 3, 49: 3, 40: 3 }),
    play: [{ tap: colorBtn(3) }],
  },
])
