// Nokta ve Kutu screen: renders the 5x5 dots, 40 clickable edges, and 16 claimed boxes.
import { connect, type Turn } from '@kampuse/games-kit'
import type { View } from './rules'

const WORDS = {
  tr: {
    you: 'Sen',
    yourTurn: 'Sıra sende',
    theirTurn: '{name} oynuyor',
    won: '{name} kazandı!',
    youWon: 'Kazandın! 🎉',
    draw: 'Berabere',
    watching: 'İzliyorsun',
    left: 'kalktı',
    leave: 'Masadan kalk',
    'Pick an edge.': 'Bir çizgi seç.',
    'That edge is taken.': 'O çizgi dolu.',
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
    left: 'left',
    leave: 'Leave the table',
    'Pick an edge.': 'Pick an edge.',
    'That edge is taken.': 'That edge is taken.',
    'Not your turn.': 'Not your turn.',
    'The game is over.': 'The game is over.',
  },
}

const kampuse = await connect<View>('nokta-kutu')
const words: Record<string, string> = WORDS[kampuse.lang] ?? WORDS.tr
const say = (key: string, vars: Record<string, string> = {}) =>
  (words[key] ?? key).replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? '')

const app = document.getElementById('app')!
app.innerHTML = `
  <div class="players"></div>
  <div class="status"></div>
  <div class="board-wrap"><div class="board"></div></div>
  ${kampuse.watching ? '' : `<button type="button" class="leave">${say('leave')}</button>`}`

const playersEl = app.querySelector<HTMLElement>('.players')!
const statusEl = app.querySelector<HTMLElement>('.status')!
const boardEl = app.querySelector<HTMLElement>('.board')!
app.querySelector('.leave')?.addEventListener('click', () => kampuse.leave())

const edgeButtons: HTMLButtonElement[] = new Array(40)
const boxCells: HTMLDivElement[] = new Array(16)

// Build the 9x9 grid: 5x5 dots, 20 horizontal edges, 20 vertical edges, 16 boxes.
for (let gr = 0; gr < 9; gr++) {
  for (let gc = 0; gc < 9; gc++) {
    const evenR = gr % 2 === 0
    const evenC = gc % 2 === 0
    if (evenR && evenC) {
      const dot = document.createElement('div')
      dot.className = 'dot'
      boardEl.append(dot)
    } else if (evenR && !evenC) {
      const idx = (gr / 2) * 4 + (gc - 1) / 2
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'edge h'
      btn.setAttribute('aria-label', `H${idx}`)
      btn.addEventListener('click', () => kampuse.move({ edge: idx }))
      boardEl.append(btn)
      edgeButtons[idx] = btn
    } else if (!evenR && evenC) {
      const idx = 20 + ((gr - 1) / 2) * 5 + gc / 2
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'edge v'
      btn.setAttribute('aria-label', `V${idx - 20}`)
      btn.addEventListener('click', () => kampuse.move({ edge: idx }))
      boardEl.append(btn)
      edgeButtons[idx] = btn
    } else {
      const idx = ((gr - 1) / 2) * 4 + (gc - 1) / 2
      const box = document.createElement('div')
      box.className = 'box'
      boardEl.append(box)
      boxCells[idx] = box
    }
  }
}

function initialFor(side: number): string {
  const name = kampuse.players[side]?.name.trim()
  return name ? name[0].toUpperCase() : String(side + 1)
}

function draw(turn: Turn<View> | null) {
  const mine = !kampuse.watching && !!turn?.turn.includes(kampuse.me.side)
  const scores = turn?.view.scores ?? []

  playersEl.innerHTML = kampuse.players
    .map((p) => {
      const isNow = !!turn?.turn.includes(p.side)
      const isMe = p.side === kampuse.me.side
      const score = scores[p.side] ?? 0
      return `
        <div class="player s${p.side}${isNow ? ' now' : ''}${p.in ? '' : ' gone'}">
          <img src="${escape(p.avatar)}" alt="" />
          <div class="info">
            <b>${escape(p.name)}</b>
            <small>${isMe ? say('you') : p.in ? '' : say('left')}</small>
          </div>
          <span class="score-pill">${score}</span>
        </div>`
    })
    .join('')

  if (!turn) return

  turn.view.edges.forEach((owner, i) => {
    const btn = edgeButtons[i]
    const dir = i < 20 ? 'h' : 'v'
    const isLast = turn.view.lastEdge === i
    if (owner === null) {
      btn.className = `edge ${dir}${mine ? ' open' : ''}`
      btn.disabled = !mine
    } else {
      btn.className = `edge ${dir} drawn s${owner}${isLast ? ' last' : ''}`
      btn.disabled = true
    }
  })

  turn.view.boxes.forEach((owner, i) => {
    const box = boxCells[i]
    if (owner === null) {
      box.className = 'box'
      box.textContent = ''
    } else {
      box.className = `box s${owner}`
      box.textContent = initialFor(owner)
    }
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
