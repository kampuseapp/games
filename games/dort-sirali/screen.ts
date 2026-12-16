import { connect, type Turn } from '@kampuse/games-kit'
import { COLS, ROWS, type View } from './rules'

const WORDS = {
  tr: {
    you: 'Sen',
    yourTurn: 'Sıra sende',
    theirTurn: '{name} oynuyor',
    won: '{name} kazandı!',
    youWon: 'Kazandın! 🎉',
    draw: 'Berabere',
    watching: 'İzliyorsun',
    left: 'Ayrıldı',
    leave: 'Masadan kalk',
    'Pick a column.': 'Bir sütun seç.',
    'That column is full.': 'Bu sütun dolu.',
    'Not your turn.': 'Sıra sende değil.',
    'The game is over.': 'Oyun bitti.',
  },
  en: {
    you: 'You',
    yourTurn: 'Your turn',
    theirTurn: '{name} is playing',
    won: '{name} won!',
    youWon: 'You won! 🎉',
    draw: 'Draw',
    watching: 'Watching',
    left: 'Left',
    leave: 'Leave the table',
    'Pick a column.': 'Pick a column.',
    'That column is full.': 'That column is full.',
    'Not your turn.': 'Not your turn.',
    'The game is over.': 'The game is over.',
  },
}

const kampuse = await connect<View>('dort-sirali')
const words: Record<string, string> = WORDS[kampuse.lang] ?? WORDS.tr
const say = (key: string, vars: Record<string, string> = {}) =>
  (words[key] ?? key).replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? '')

const app = document.getElementById('app')!
app.innerHTML = `
  <div class="players"></div>
  <div class="status"></div>
  <div class="board-wrap"><div class="board"></div></div>
  ${kampuse.watching ? '' : `<button class="leave" type="button">${say('leave')}</button>`}
`

const playersEl = app.querySelector<HTMLElement>('.players')!
const statusEl = app.querySelector<HTMLElement>('.status')!
const boardEl = app.querySelector<HTMLElement>('.board')!
app.querySelector('.leave')?.addEventListener('click', () => kampuse.leave())

const slots = Array.from({ length: COLS * ROWS }, (_, i) => {
  const col = i % COLS
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'slot'
  button.dataset.col = String(col)
  button.setAttribute('aria-label', `${col + 1}`)
  const disc = document.createElement('span')
  disc.className = 'disc'
  button.append(disc)
  button.addEventListener('click', () => kampuse.move({ col }))
  boardEl.append(button)
  return button
})

function draw(turn: Turn<View> | null) {
  const mine = !kampuse.watching && !!turn?.turn.includes(kampuse.me.side)
  playersEl.innerHTML = kampuse.players
    .map((p) => {
      const colorClass = p.side === 0 ? 'red' : 'yellow'
      const sub = p.side === kampuse.me.side ? say('you') : p.in ? '' : say('left')
      return `
        <div class="player${turn?.turn.includes(p.side) ? ' now' : ''}${p.in ? '' : ' gone'}">
          <img src="${escape(p.avatar)}" alt="" />
          <div class="meta"><b>${escape(p.name)}</b><small>${sub}</small></div>
          <span class="disc-badge ${colorClass}" aria-hidden="true"></span>
        </div>`
    })
    .join('')

  if (!turn) return

  const { cells, winLine, lastCell } = turn.view
  cells.forEach((c, i) => {
    const col = i % COLS
    const colOpen = mine && !turn.over && cells[col] === null
    const button = slots[i]
    const color = c === 0 ? ' red' : c === 1 ? ' yellow' : ''
    const win = winLine?.includes(i) ? ' win' : ''
    const dropped = lastCell === i ? ' dropped' : ''
    const open = colOpen ? ' open' : ''
    button.className = `slot${color}${win}${dropped}${open}`
    button.disabled = !colOpen
  })

  statusEl.innerHTML = statusText(turn, mine)
}

function statusText(turn: Turn<View>, mine: boolean): string {
  if (turn.over) {
    const [winner] = turn.over.winners
    if (winner === undefined) return say('draw')
    return winner === kampuse.me.side
      ? say('youWon')
      : say('won', { name: escape(kampuse.players[winner]?.name ?? '') })
  }
  const clock =
    turn.ends === null
      ? ''
      : ` <span class="clock">${Math.max(0, Math.ceil((turn.ends - Date.now()) / 1000))}</span>`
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
setInterval(
  () =>
    kampuse.last &&
    !kampuse.last.over &&
    (statusEl.innerHTML = statusText(
      kampuse.last,
      !kampuse.watching && kampuse.last.turn.includes(kampuse.me.side),
    )),
  500,
)

draw(kampuse.last)
