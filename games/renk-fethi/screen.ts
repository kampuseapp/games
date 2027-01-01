// The board and the color palette, nothing else: Kampüse draws the players, scores, clock and end around it.
import { connect } from '@kampuse/games-kit'
import { CELLS, COLORS, SIZE, type View } from './rules'

const kampuse = await connect<View>()

const app = document.getElementById('app')!

const board = document.createElement('div')
board.className = 'k-board conquest'
board.style.setProperty('--cols', String(SIZE))
board.style.setProperty('--rows', String(SIZE))
board.style.setProperty('--room', '66px')

const palette = document.createElement('div')
palette.className = 'palette'

app.append(board, palette)

const cellEls = Array.from({ length: CELLS }, () => {
  const el = document.createElement('div')
  el.className = 'k-cell cell'
  board.append(el)
  return el
})

const swatchEls = Array.from({ length: COLORS }, (_, color) => {
  const btn = document.createElement('button')
  btn.type = 'button'
  btn.className = `k-btn swatch c${color}`
  btn.dataset.color = String(color)
  btn.setAttribute('aria-label', kampuse.t('Color {n}', { n: color + 1 }))
  btn.onclick = () => {
    if (kampuse.myTurn) kampuse.move({ color })
  }
  palette.append(btn)
  return btn
})

let drawnTurnCount: number | null = null

kampuse.on('view', ({ view, over }) => {
  const mine = kampuse.myTurn && !over

  if (drawnTurnCount !== null && view.turnCount > drawnTurnCount) {
    kampuse.sound('pop')
  }
  drawnTurnCount = view.turnCount

  for (let i = 0; i < CELLS; i++) {
    const el = cellEls[i]
    const c = view.board[i]
    const o = view.owner[i]
    const isMine = kampuse.me.side >= 0 && o === kampuse.me.side
    el.className = `k-cell cell c${c}${o === -1 ? ' unowned' : isMine ? ' owned mine' : ' owned'}`
    if (o === -1) {
      el.replaceChildren()
    } else {
      const existing = el.firstElementChild as HTMLElement | null
      if (existing && existing.dataset.side === String(o)) continue
      const mark = document.createElement('span')
      mark.className = 'k-mark'
      mark.dataset.side = String(o)
      el.replaceChildren(mark)
    }
  }

  const usedColors = new Set<number>()
  for (let s = 0; s < view.active.length; s++) {
    if (view.active[s] && view.playerColor[s] >= 0) usedColors.add(view.playerColor[s])
  }

  for (let color = 0; color < COLORS; color++) {
    const btn = swatchEls[color]
    const used = usedColors.has(color)
    const can = mine && !used
    btn.disabled = !can
    btn.className = `k-btn swatch c${color}${can ? ' can' : ''}${used ? ' used' : ''}`
    btn.textContent = used ? '✕' : ''
  }
})

kampuse.on('refused', () => {
  board.classList.remove('k-shake')
  void board.offsetWidth
  board.classList.add('k-shake')
})
