import { connect, type Turn } from '@kampuse/games-kit'
import type { View } from './rules'

const WORDS = {
  tr: {
    you: 'Sen',
    yourTurn1: 'İlk kartını seç',
    yourTurn2: 'İkinci kartını seç',
    theirTurn: '{name} oynuyor',
    won: '{name} kazandı!',
    youWon: 'Kazandın! 🎉',
    draw: 'Berabere!',
    watching: 'İzliyorsun',
    left: 'kalktı',
    leave: 'Masadan kalk',
    'Pick a card.': 'Bir kart seç.',
    'That card is already matched.': 'Bu kart zaten eşleşti.',
    'Pick a different card.': 'Farklı bir kart seç.',
    'Not your turn.': 'Sıra sende değil.',
    'The game is over.': 'Oyun bitti.',
  },
  en: {
    you: 'You',
    yourTurn1: 'Pick your 1st card',
    yourTurn2: 'Pick your 2nd card',
    theirTurn: '{name} is playing',
    won: '{name} won!',
    youWon: 'You won! 🎉',
    draw: 'Draw!',
    watching: 'Watching',
    left: 'left',
    leave: 'Leave the table',
    'Pick a card.': 'Pick a card.',
    'That card is already matched.': 'That card is already matched.',
    'Pick a different card.': 'Pick a different card.',
    'Not your turn.': 'Not your turn.',
    'The game is over.': 'The game is over.',
  },
}

const kampuse = await connect<View>('hafiza-duellosu')
const words: Record<string, string> = WORDS[kampuse.lang] ?? WORDS.tr
const say = (key: string, vars: Record<string, string> = {}) =>
  (words[key] ?? key).replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? '')

const app = document.getElementById('app')!
app.innerHTML = `
  <div class="players"></div>
  <div class="status"></div>
  <div class="board"></div>
  ${kampuse.watching ? '' : `<button type="button" class="leave">${say('leave')}</button>`}
`

const playersEl = app.querySelector<HTMLElement>('.players')!
const statusEl = app.querySelector<HTMLElement>('.status')!
const boardEl = app.querySelector<HTMLElement>('.board')!
app.querySelector('.leave')?.addEventListener('click', () => kampuse.leave())

const cards = Array.from({ length: 16 }, (_, i) => {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'card down'
  button.addEventListener('click', () => kampuse.move({ card: i }))
  boardEl.append(button)
  return button
})

function escape(text: string): string {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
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
  if (mine) {
    return (turn.view.first === null ? say('yourTurn1') : say('yourTurn2')) + clock
  }
  const activeSide = turn.turn[0]
  const name = activeSide !== undefined ? (kampuse.players[activeSide]?.name ?? '') : ''
  return (kampuse.watching ? `${say('watching')} · ` : '') + say('theirTurn', { name: escape(name) }) + clock
}

function draw(turn: Turn<View> | null) {
  const mine = !kampuse.watching && !!turn?.turn.includes(kampuse.me.side)
  const scores = turn?.view.scores ?? []
  const active = turn?.view.active ?? []

  playersEl.innerHTML = kampuse.players
    .map((p) => {
      const isNow = !!turn?.turn.includes(p.side)
      const isGone = !p.in || active[p.side] === false
      const score = scores[p.side] ?? 0
      const roleLabel = p.side === kampuse.me.side ? say('you') : isGone ? say('left') : ''
      return `
        <div class="player${isNow ? ' now' : ''}${isGone ? ' gone' : ''}">
          <img src="${escape(p.avatar)}" alt="">
          <div class="player-info">
            <b>${escape(p.name)}</b>
            <small>${roleLabel}</small>
          </div>
          <span class="score">${score}</span>
        </div>`
    })
    .join('')

  if (!turn) return

  const { visible, matched, first, lastPair } = turn.view
  visible.forEach((emoji, i) => {
    const button = cards[i]
    const isMatched = matched[i]
    const isFirst = first === i
    const isMismatch = !isMatched && !!lastPair && (lastPair[0] === i || lastPair[1] === i)
    const isUp = isMatched || isFirst || isMismatch

    button.textContent = isUp && emoji !== null ? emoji : '?'
    const classes = ['card']
    if (!isUp) classes.push('down')
    if (isMatched) classes.push('matched')
    else if (isFirst) classes.push('first')
    else if (isMismatch) classes.push('mismatch')
    if (!isMatched && !isFirst && mine) classes.push('open')

    button.className = classes.join(' ')
    button.disabled = !mine || isMatched || isFirst
  })

  statusEl.innerHTML = statusText(turn, mine)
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
