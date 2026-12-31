// The board, and nothing else: Kampüse draws the players, the clock and the end around it. A tap on a column is sent as a move, the
// rules (rules.ts) judge it, and the next view shows what came of it.
import { connect } from '@kampuse/games-kit'
import { COLS, ROWS, type View } from './rules'

const kampuse = await connect<View>()

const div = (name: string) => {
  const el = document.createElement('div')
  el.className = name
  return el
}
const board = div('k-board comb')
board.dataset.side = String(kampuse.me.side)
document.getElementById('app')!.append(board)

const cells = Array.from({ length: COLS * ROWS }, () => {
  const cell = div('slot')
  board.append(cell)
  return cell
})
// One button a column, over the whole of it: easier for a thumb than forty-two.
const columns = div('columns')
for (let col = 0; col < COLS; col++) {
  const button = document.createElement('button')
  button.setAttribute('aria-label', kampuse.t('Column {n}', { n: col + 1 }))
  button.onclick = () => {
    if (kampuse.myTurn) kampuse.move({ col })
  }
  columns.append(button)
}
board.append(columns)

/** The board as it was last drawn; null until the first view, which is there at once, with nothing falling. */
let drawn: View['cells'] | null = null

kampuse.on('view', ({ view, over }) => {
  const mine = kampuse.myTurn && !over
  board.classList.toggle('mine', mine)
  board.classList.toggle('decided', !!view.line)
  view.cells.forEach((side, i) => {
    const cell = cells[i]
    const row = Math.floor(i / COLS)
    const below = i + COLS
    // Where a piece would land in this column.
    const lands = side === null && (below >= view.cells.length || view.cells[below] !== null)
    cell.className = `slot${mine && lands ? ' can' : ''}${view.last === i ? ' last' : ''}${view.line?.includes(i) ? ' four' : ''}`
    if (side === null) return cell.replaceChildren()
    if (drawn && drawn[i] === side) return
    const piece = div('piece')
    piece.dataset.side = String(side)
    if (drawn) {
      piece.classList.add('falls')
      piece.style.setProperty('--from', String(row + 1))
      piece.onanimationend = () => piece.classList.remove('falls')
      kampuse.sound('place')
    }
    cell.replaceChildren(piece)
  })
  drawn = view.cells
})
