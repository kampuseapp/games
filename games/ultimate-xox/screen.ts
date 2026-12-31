// Nine small boards. The ones that can be played on are lit; the rest wait in the shade.
import { connect } from '@kampuse/games-kit'
import type { View } from './rules'

const kampuse = await connect<View>()

const div = (name: string) => {
  const el = document.createElement('div')
  el.className = name
  return el
}
const mark = (side: number) => {
  const el = div(side ? 'mark o' : 'mark x')
  el.dataset.side = String(side)
  return el
}
const big = div('big')
big.dataset.side = String(kampuse.me.side)
document.getElementById('app')!.append(big)

const boards = Array.from({ length: 9 }, (_, b) => {
  const el = div('small')
  const cells = Array.from({ length: 9 }, (_, c) => {
    const cell = document.createElement('button')
    cell.className = 'cell'
    cell.dataset.at = `${b}-${c}`
    cell.setAttribute('aria-label', kampuse.t('Board {b}, square {c}', { b: b + 1, c: c + 1 }))
    cell.onclick = () => {
      if (kampuse.myTurn) kampuse.move({ board: b, cell: c })
    }
    el.append(cell)
    return cell
  })
  big.append(el)
  return { el, cells, claim: null as HTMLElement | null }
})

let seen: View | null = null
kampuse.on('view', ({ view, over }) => {
  big.classList.toggle('mine', kampuse.myTurn && !over)
  let taken = false
  boards.forEach((board, b) => {
    const claim = view.boards[b]
    board.el.classList.toggle('lit', !over && claim === null && (view.on === null || view.on === b))
    board.el.classList.toggle('done', claim !== null)
    board.el.classList.toggle('row', !!view.line?.includes(b))
    board.cells.forEach((cell, c) => {
      const side = view.cells[b * 9 + c]
      cell.classList.toggle('last', view.last === b * 9 + c)
      if (side === null) cell.replaceChildren()
      else if (!cell.firstChild || seen?.cells[b * 9 + c] !== side) {
        const el = mark(side)
        if (seen) el.classList.add('k-pop')
        cell.replaceChildren(el)
      }
    })
    if (typeof claim === 'number') {
      if (!board.claim) {
        board.claim = mark(claim)
        board.claim.classList.add('claim')
        if (seen) board.claim.classList.add('lands')
        board.el.append(board.claim)
        taken = !!seen
      }
    } else {
      board.claim?.remove()
      board.claim = null
    }
  })
  big.classList.toggle('decided', !!view.line)
  if (seen) kampuse.sound(taken ? 'good' : 'place')
  seen = view
})
