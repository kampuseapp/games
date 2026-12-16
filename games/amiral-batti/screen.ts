import { connect, type Turn } from '@kampuse/games-kit'
import { CELL_COUNT, type ShotMark, type View } from './rules'

const WORDS = {
  tr: {
    you: 'Sen',
    yourTurn: 'Sıra sende · Ateş et!',
    theirTurn: '{name} nişan alıyor',
    won: '{name} kazandı!',
    youWon: 'Kazandın! 🎉',
    watching: 'İzliyorsun',
    left: 'kalktı',
    leave: 'Masadan kalk',
    targetTitle: 'Hedef Deniz',
    fleetTitle: 'Senin Filon',
    watchBoardA: '1. Oyuncu Filosu',
    watchBoardB: '2. Oyuncu Filosu',
    remaining: '{n} kaldı',
    'Pick a cell.': 'Bir kare seç.',
    'Already shot there.': 'Oraya zaten ateş ettin.',
    'Not your turn.': 'Sıra sende değil.',
    'The game is over.': 'Oyun bitti.',
  },
  en: {
    you: 'You',
    yourTurn: 'Your turn · Fire!',
    theirTurn: '{name} is aiming',
    won: '{name} won!',
    youWon: 'You won! 🎉',
    watching: 'Watching',
    left: 'left',
    leave: 'Leave the table',
    targetTitle: 'Target Sea',
    fleetTitle: 'Your Fleet',
    watchBoardA: 'Player 1 Fleet',
    watchBoardB: 'Player 2 Fleet',
    remaining: '{n} left',
    'Pick a cell.': 'Pick a cell.',
    'Already shot there.': 'Already shot there.',
    'Not your turn.': 'Not your turn.',
    'The game is over.': 'The game is over.',
  },
}

const kampuse = await connect<View>('amiral-batti')
const words: Record<string, string> = WORDS[kampuse.lang] ?? WORDS.en
const say = (key: string, vars: Record<string, string | number> = {}) =>
  (words[key] ?? key).replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ''))

const app = document.getElementById('app')!
app.innerHTML = `
  <div class="players"></div>
  <div class="status"></div>
  <div class="target-wrap">
    <div class="section-label">
      <span>${say(kampuse.watching ? 'watchBoardB' : 'targetTitle')}</span>
      <span class="opp-rem"></span>
    </div>
    <div class="grid target-grid"></div>
  </div>
  <div class="fleet-wrap">
    <div class="section-label">
      <span>${say(kampuse.watching ? 'watchBoardA' : 'fleetTitle')}</span>
      <span class="my-rem"></span>
    </div>
    <div class="grid fleet-grid"></div>
  </div>
  ${kampuse.watching ? '' : `<button type="button" class="leave">${say('leave')}</button>`}
`

const playersEl = app.querySelector<HTMLElement>('.players')!
const statusEl = app.querySelector<HTMLElement>('.status')!
const targetGridEl = app.querySelector<HTMLElement>('.target-grid')!
const fleetGridEl = app.querySelector<HTMLElement>('.fleet-grid')!
const oppRemEl = app.querySelector<HTMLElement>('.opp-rem')!
const myRemEl = app.querySelector<HTMLElement>('.my-rem')!

app.querySelector('.leave')?.addEventListener('click', () => kampuse.leave())

const targetCells = Array.from({ length: CELL_COUNT }, (_, i) => {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'cell'
  button.addEventListener('click', () => kampuse.move({ cell: i }))
  targetGridEl.append(button)
  return button
})

const fleetCells = Array.from({ length: CELL_COUNT }, () => {
  const cell = document.createElement('div')
  cell.className = 'mini-cell'
  fleetGridEl.append(cell)
  return cell
})

function markGlyph(mark: ShotMark): string {
  if (mark === 'hit') return '🔥'
  if (mark === 'miss') return '•'
  if (mark === 'sunk') return '💀'
  return ''
}

function draw(turn: Turn<View> | null) {
  const mySide = kampuse.watching ? 0 : kampuse.me.side
  const oppSide = mySide === 0 ? 1 : 0
  const mine = !kampuse.watching && !!turn?.turn.includes(kampuse.me.side)

  const remBySide: [number, number] = turn
    ? mySide === 0
      ? [turn.view.myRemaining, turn.view.oppRemaining]
      : [turn.view.oppRemaining, turn.view.myRemaining]
    : [14, 14]

  playersEl.innerHTML = kampuse.players
    .map((p) => {
      const tag = !kampuse.watching && p.side === kampuse.me.side ? say('you') : p.in ? '' : say('left')
      return `
        <div class="player${turn?.turn.includes(p.side) ? ' now' : ''}${p.in ? '' : ' gone'}">
          <img src="${escapeHtml(p.avatar)}" alt="" />
          <div class="info">
            <b>${escapeHtml(p.name)}</b>
            ${tag ? `<small>${tag}</small>` : ''}
          </div>
          <span class="ships-left">🚢 ${remBySide[p.side] ?? 0}</span>
        </div>
      `
    })
    .join('')

  if (!turn) return

  const { view } = turn
  const myShipSet = new Set(view.myShips)
  const lastShot = view.lastShot

  oppRemEl.textContent = say('remaining', { n: view.oppRemaining })
  myRemEl.textContent = say('remaining', { n: view.myRemaining })

  view.myShots.forEach((mark, i) => {
    const btn = targetCells[i]
    const isLast = lastShot && lastShot.by === mySide && lastShot.cell === i
    btn.textContent = markGlyph(mark)
    btn.className = `cell${mark ? ` ${mark}` : ''}${mine && mark === null ? ' open' : ''}${isLast ? ' last' : ''}`
    btn.disabled = !mine || mark !== null
  })

  view.incomingShots.forEach((mark, i) => {
    const el = fleetCells[i]
    const hasShip = myShipSet.has(i)
    const isLast = lastShot && lastShot.by === oppSide && lastShot.cell === i
    el.textContent = markGlyph(mark)
    el.className = `mini-cell${hasShip ? ' ship' : ''}${mark ? ` ${mark}` : ''}${isLast ? ' last' : ''}`
  })

  statusEl.innerHTML = statusText(turn, mine)
}

function statusText(turn: Turn<View>, mine: boolean): string {
  if (turn.over) {
    const [winner] = turn.over.winners
    if (winner === undefined) return ''
    return winner === kampuse.me.side ? say('youWon') : say('won', { name: escapeHtml(kampuse.players[winner].name) })
  }
  const clock = turn.ends === null ? '' : ` <span class="clock">${Math.max(0, Math.ceil((turn.ends - Date.now()) / 1000))}</span>`
  if (mine) return say('yourTurn') + clock
  const name = kampuse.players[turn.turn[0]]?.name ?? ''
  return (kampuse.watching ? `${say('watching')} · ` : '') + say('theirTurn', { name: escapeHtml(name) }) + clock
}

function escapeHtml(text: string): string {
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

setInterval(() => {
  if (kampuse.last && !kampuse.last.over) {
    const mine = !kampuse.watching && kampuse.last.turn.includes(kampuse.me.side)
    statusEl.innerHTML = statusText(kampuse.last, mine)
  }
}, 500)

draw(kampuse.last)
