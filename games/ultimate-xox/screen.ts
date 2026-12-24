// Ultimate XOX screen: draws the view Kampuse sends and taps a square as a move. The rules decide.
import { connect, type Turn } from '@kampuse/games-kit'
import type { View } from './rules'

const WORDS = {
  tr: {
    you: 'Sen', yourTurn: 'Sıra sende', theirTurn: '{name} oynuyor', won: '{name} kazandı!', youWon: 'Kazandın! 🎉', draw: 'Berabere',
    watching: 'İzliyorsun', left: 'kalktı', leave: 'Masadan kalk',
    free: 'İstediğin açık tahtaya oyna', forced: 'Vurgulanan tahtaya oyna',
    'Pick a square.': 'Bir kare seç.',
    'That square is taken.': 'O kare dolu.',
    'That board is closed.': 'O tahta kapandı.',
    'Play in the highlighted board.': 'Vurgulanan tahtaya oyna.',
    'Not your turn.': 'Sıra sende değil.',
    'The game is over.': 'Oyun bitti.',
  },
  en: {
    you: 'You', yourTurn: 'Your turn', theirTurn: '{name} is playing', won: '{name} won!', youWon: 'You won! 🎉', draw: 'Draw',
    watching: 'Watching', left: 'left', leave: 'Leave the table',
    free: 'Play on any open board', forced: 'Play on the highlighted board',
    'Pick a square.': 'Pick a square.',
    'That square is taken.': 'That square is taken.',
    'That board is closed.': 'That board is closed.',
    'Play in the highlighted board.': 'Play in the highlighted board.',
    'Not your turn.': 'Not your turn.',
    'The game is over.': 'The game is over.',
  },
}

const kampuse = await connect<View>('ultimate-xox')
const words: Record<string, string> = WORDS[kampuse.lang]
const say = (key: string, vars: Record<string, string> = {}) => (words[key] ?? key).replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? '')
const MARKS = ['X', 'O']

const app = document.getElementById('app')!
app.innerHTML = `
  <div class="players"></div>
  <div class="status"></div>
  <div class="hint"></div>
  <div class="board"></div>
  ${kampuse.watching ? '' : `<button class="leave">${say('leave')}</button>`}`
const playersEl = app.querySelector<HTMLElement>('.players')!
const statusEl = app.querySelector<HTMLElement>('.status')!
const hintEl = app.querySelector<HTMLElement>('.hint')!
const boardEl = app.querySelector<HTMLElement>('.board')!
app.querySelector('.leave')?.addEventListener('click', () => kampuse.leave())

const minis = Array.from({ length: 9 }, (_, board) => {
  const mini = document.createElement('div')
  mini.className = 'mini'
  const cells = Array.from({ length: 9 }, (_, cell) => {
    const button = document.createElement('button')
    button.className = 'cell'
    button.addEventListener('click', () => kampuse.move({ board, cell }))
    mini.append(button)
    return button
  })
  const overlay = document.createElement('div')
  overlay.className = 'overlay'
  mini.append(overlay)
  boardEl.append(mini)
  return { mini, cells, overlay }
})

function canPlay(view: View, board: number, cell: number): boolean {
  if (view.boards[board] !== null) return false
  if (view.cells[board * 9 + cell] !== null) return false
  if (view.forced !== null && view.forced !== board) return false
  return true
}

function draw(turn: Turn<View> | null) {
  const mine = !kampuse.watching && !!turn?.turn.includes(kampuse.me.side)
  playersEl.innerHTML = kampuse.players
    .map((p) => `
      <div class="player${turn?.turn.includes(p.side) ? ' now' : ''}${p.in ? '' : ' gone'}">
        <img src="${escape(p.avatar)}" alt="">
        <div><b>${escape(p.name)}</b><small>${p.side === kampuse.me.side ? say('you') : p.in ? '' : say('left')}</small></div>
        <span class="mark">${MARKS[p.side]}</span>
      </div>`)
    .join('')
  if (!turn) return
  const view = turn.view
  minis.forEach((ui, board) => {
    const claim = view.boards[board]
    const closed = claim !== null
    const mustPlay = !turn.over && view.forced === board
    ui.mini.className = `mini${closed ? ' closed' : ''}${mustPlay ? ' forced' : ''}${claim === 0 ? ' won-x' : ''}${claim === 1 ? ' won-o' : ''}${claim === -1 ? ' drawn' : ''}${view.metaLine?.includes(board) ? ' meta' : ''}`
    ui.overlay.className = `overlay${claim === 0 ? ' x' : claim === 1 ? ' o' : claim === -1 ? ' draw' : ''}`
    ui.overlay.textContent = claim === 0 ? 'X' : claim === 1 ? 'O' : claim === -1 ? '=' : ''
    ui.cells.forEach((button, cell) => {
      const mark = view.cells[board * 9 + cell]
      const open = mine && canPlay(view, board, cell)
      const last = view.last?.board === board && view.last.cell === cell
      const win = view.boardLines[board]?.includes(cell)
      button.textContent = mark === null ? '' : MARKS[mark]
      button.className = `cell${mark === 0 ? ' x' : mark === 1 ? ' o' : ''}${win ? ' win' : ''}${last ? ' last' : ''}${open ? ' open' : ''}`
      button.disabled = !open
    })
  })
  statusEl.innerHTML = statusText(turn, mine)
  hintEl.textContent = turn.over ? '' : view.forced === null ? say('free') : say('forced')
}

function statusText(turn: Turn<View>, mine: boolean): string {
  if (turn.over) {
    const [winner] = turn.over.winners
    if (winner === undefined) return say('draw')
    return winner === kampuse.me.side ? say('youWon') : say('won', { name: escape(kampuse.players[winner].name) })
  }
  const clock = turn.ends === null ? '' : ` <span class="clock">${Math.max(0, Math.ceil((turn.ends - Date.now()) / 1000))}</span>`
  if (mine) return say('yourTurn') + clock
  const name = kampuse.players[turn.turn[0]]?.name ?? ''
  return (kampuse.watching ? `${say('watching')} · ` : '') + say('theirTurn', { name: escape(name) }) + clock
}

function escape(text: string) {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
}

let toastTimer = 0
kampuse.on('refused', (reason) => {
  document.querySelector('.toast')?.remove()
  const toast = document.createElement('div')
  toast.className = 'toast'
  toast.textContent = say(reason)
  document.body.append(toast)
  clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => toast.remove(), 1800)
})
kampuse.on('view', draw)
kampuse.on('players', () => draw(kampuse.last))
setInterval(() => kampuse.last && !kampuse.last.over && (statusEl.innerHTML = statusText(kampuse.last, !kampuse.watching && kampuse.last.turn.includes(kampuse.me.side))), 500)
draw(kampuse.last)
