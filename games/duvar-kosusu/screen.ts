import { connect } from '@kampuse/games-kit'
import { BOARD_SIZE, WALL_GRID, type View, type WallDir } from './rules'

const kampuse = await connect<View>()

type Mode = 'step' | 'h' | 'v'
let mode: Mode = 'step'
let lastView: View | null = null
let lastOver = false

const app = document.getElementById('app')!

const boardWrap = document.createElement('div')
boardWrap.className = 'board-wrap'

const boardEl = document.createElement('div')
boardEl.className = 'board'
boardWrap.append(boardEl)

const controls = document.createElement('div')
controls.className = 'controls'

const modes: { id: Mode; label: string }[] = [
  { id: 'step', label: kampuse.t('Move') },
  { id: 'h', label: kampuse.t('Wall ━') },
  { id: 'v', label: kampuse.t('Wall ┃') },
]

const modeBtns = modes.map(({ id, label }) => {
  const btn = document.createElement('button')
  btn.type = 'button'
  btn.className = 'k-btn k-btn-small mode-btn'
  btn.dataset.mode = id
  btn.textContent = label
  btn.onclick = () => {
    mode = id
    if (lastView) draw(lastView, lastOver)
  }
  controls.append(btn)
  return btn
})

app.replaceChildren(boardWrap, controls)

const cellEls: HTMLButtonElement[][] = []
const interEls: HTMLButtonElement[][] = []

for (let r = 0; r < BOARD_SIZE; r++) {
  cellEls[r] = []
  for (let c = 0; c < BOARD_SIZE; c++) {
    const cell = document.createElement('button')
    cell.type = 'button'
    cell.className = `cell${r === 0 ? ' goal-0' : r === BOARD_SIZE - 1 ? ' goal-1' : ''}`
    cell.dataset.cell = `${r},${c}`
    cell.style.gridRow = String(r * 2 + 1)
    cell.style.gridColumn = String(c * 2 + 1)
    cell.onclick = () => {
      if (!kampuse.myTurn) return
      if (mode === 'step') {
        kampuse.move({ kind: 'step', r, c })
      } else {
        const wr = Math.min(r, WALL_GRID - 1)
        const wc = Math.min(c, WALL_GRID - 1)
        kampuse.move({ kind: 'wall', r: wr, c: wc, dir: mode as WallDir })
      }
    }
    boardEl.append(cell)
    cellEls[r][c] = cell
  }
}

for (let wr = 0; wr < WALL_GRID; wr++) {
  interEls[wr] = []
  for (let wc = 0; wc < WALL_GRID; wc++) {
    const inter = document.createElement('button')
    inter.type = 'button'
    inter.className = 'inter'
    inter.dataset.inter = `${wr},${wc}`
    inter.style.gridRow = String(wr * 2 + 2)
    inter.style.gridColumn = String(wc * 2 + 2)
    inter.onclick = () => {
      if (!kampuse.myTurn) return
      if (mode === 'h' || mode === 'v') {
        kampuse.move({ kind: 'wall', r: wr, c: wc, dir: mode })
      }
    }
    boardEl.append(inter)
    interEls[wr][wc] = inter
  }
}

function makePawn(side: 0 | 1): HTMLSpanElement {
  const pawn = document.createElement('span')
  pawn.className = 'pawn'
  pawn.dataset.side = String(side)
  const mark = document.createElement('span')
  mark.className = 'k-mark'
  mark.dataset.side = String(side)
  pawn.append(mark)
  return pawn
}

function draw(view: View, over: boolean) {
  const prevWalls = lastView?.walls.length ?? view.walls.length
  const prevPos = lastView?.pos
  const movedPawn =
    prevPos &&
    (prevPos[0].r !== view.pos[0].r ||
      prevPos[0].c !== view.pos[0].c ||
      prevPos[1].r !== view.pos[1].r ||
      prevPos[1].c !== view.pos[1].c)
  if (view.walls.length > prevWalls) kampuse.sound('place')
  else if (movedPawn) kampuse.sound('tap')

  lastView = view
  lastOver = over

  const mine = kampuse.myTurn && !over
  const mySide = kampuse.me.side
  const myWalls = mySide === 0 || mySide === 1 ? view.wallsLeft[mySide] : 0
  if (mode !== 'step' && myWalls <= 0) mode = 'step'

  for (const btn of modeBtns) {
    const m = btn.dataset.mode as Mode
    const active = mode === m
    btn.classList.toggle('k-btn-honey', active)
    btn.disabled = !mine || (m !== 'step' && myWalls <= 0)
  }

  const legalSet = new Set(view.legalSteps.map((p) => `${p.r},${p.c}`))
  const wallMode = mine && mode !== 'step' && myWalls > 0

  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const el = cellEls[r][c]
      const isP0 = view.pos[0].r === r && view.pos[0].c === c
      const isP1 = view.pos[1].r === r && view.pos[1].c === c
      const isLegal = mine && mode === 'step' && legalSet.has(`${r},${c}`)
      el.className = `cell${r === 0 ? ' goal-0' : r === BOARD_SIZE - 1 ? ' goal-1' : ''}${isLegal ? ' legal' : ''}${wallMode ? ' wall-target' : ''}`
      if (isP0) el.replaceChildren(makePawn(0))
      else if (isP1) el.replaceChildren(makePawn(1))
      else el.replaceChildren()
    }
  }

  for (let wr = 0; wr < WALL_GRID; wr++) {
    for (let wc = 0; wc < WALL_GRID; wc++) {
      interEls[wr][wc].className = `inter${wallMode ? ' open' : ''}`
    }
  }

  for (const old of boardEl.querySelectorAll('.wall-bar')) old.remove()
  for (const w of view.walls) {
    const bar = document.createElement('div')
    bar.className = 'wall-bar'
    if (w.dir === 'h') {
      bar.style.gridRow = String(w.r * 2 + 2)
      bar.style.gridColumn = `${w.c * 2 + 1} / span 3`
    } else {
      bar.style.gridRow = `${w.r * 2 + 1} / span 3`
      bar.style.gridColumn = String(w.c * 2 + 2)
    }
    boardEl.append(bar)
  }
}

kampuse.on('view', ({ view, over }) => draw(view, !!over))
kampuse.on('refused', () => {
  kampuse.sound('bad')
  kampuse.buzz()
  boardWrap.classList.remove('k-shake')
  void boardWrap.offsetWidth
  boardWrap.classList.add('k-shake')
})
