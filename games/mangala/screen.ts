// Mangala's screen: draws what Kampuse sends and sends pit taps back as moves.
import { connect, type Turn } from '@kampuse/games-kit'
import type { View } from './rules'

const WORDS = {
  tr: {
    you: 'Sen',
    yourTurn: 'Sıra sende',
    theirTurn: '{name} oynuyor',
    won: '{name} kazandı!',
    youWon: 'Kazandın! 🎉',
    draw: 'Berabere (24 - 24)',
    watching: 'İzliyorsun',
    left: 'kalktı',
    leave: 'Masadan kalk',
    extraTurn: 'Hazineye denk geldi — tekrar oyna!',
    captured: '{count} taş toplandı!',
    yourTreasury: 'Hazine',
    oppTreasury: 'Rakip',
    'Pick a pit.': 'Bir kuyu seç.',
    'Pick your own pit.': 'Kendi kuyunu seç.',
    'That pit is empty.': 'Bu kuyu boş.',
    'Not your turn.': 'Sıra sende değil.',
    'The game is over.': 'Oyun bitti.',
  },
  en: {
    you: 'You',
    yourTurn: 'Your turn',
    theirTurn: '{name} is playing',
    won: '{name} won!',
    youWon: 'You won! 🎉',
    draw: 'Draw (24 - 24)',
    watching: 'Watching',
    left: 'left',
    leave: 'Leave the table',
    extraTurn: 'Landed in treasury — play again!',
    captured: 'Captured {count} stones!',
    yourTreasury: 'Yours',
    oppTreasury: 'Opp',
    'Pick a pit.': 'Pick a pit.',
    'Pick your own pit.': 'Pick your own pit.',
    'That pit is empty.': 'That pit is empty.',
    'Not your turn.': 'Not your turn.',
    'The game is over.': 'The game is over.',
  },
}

const kampuse = await connect<View>('mangala')
const words: Record<string, string> = WORDS[kampuse.lang] ?? WORDS.tr
const say = (key: string, vars: Record<string, string> = {}) =>
  (words[key] ?? key).replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? '')

// Perspective: bottom row is always the viewing player's own pits (side 0 for spectators).
const bottomSide: 0 | 1 = !kampuse.watching && kampuse.me.side === 1 ? 1 : 0
const topOrder = bottomSide === 0 ? [12, 11, 10, 9, 8, 7] : [5, 4, 3, 2, 1, 0]
const bottomOrder = bottomSide === 0 ? [0, 1, 2, 3, 4, 5] : [7, 8, 9, 10, 11, 12]
const leftTreasuryIdx = bottomSide === 0 ? 13 : 6
const rightTreasuryIdx = bottomSide === 0 ? 6 : 13

const app = document.getElementById('app')!
app.innerHTML = `
  <div class="players"></div>
  <div class="status"></div>
  <div class="board-wrap">
    <div class="board"></div>
  </div>
  ${kampuse.watching ? '' : `<button type="button" class="leave">${say('leave')}</button>`}`

const playersEl = app.querySelector<HTMLElement>('.players')!
const statusEl = app.querySelector<HTMLElement>('.status')!
const boardEl = app.querySelector<HTMLElement>('.board')!
app.querySelector('.leave')?.addEventListener('click', () => kampuse.leave())

const leftTreasuryEl = document.createElement('div')
leftTreasuryEl.className = 'treasury left'
leftTreasuryEl.innerHTML = `<span class="label">${say('oppTreasury')}</span><div class="pebbles"></div><span class="count">0</span>`

const rightTreasuryEl = document.createElement('div')
rightTreasuryEl.className = 'treasury right'
rightTreasuryEl.innerHTML = `<span class="label">${say('yourTreasury')}</span><div class="pebbles"></div><span class="count">0</span>`

const pitButtons = new Map<number, HTMLButtonElement>()

function createPitButton(pitIdx: number): HTMLButtonElement {
  const btn = document.createElement('button')
  btn.type = 'button'
  btn.className = 'pit'
  btn.innerHTML = '<div class="pebbles"></div><span class="count">0</span>'
  btn.addEventListener('click', () => kampuse.move({ pit: pitIdx }))
  pitButtons.set(pitIdx, btn)
  return btn
}

boardEl.append(leftTreasuryEl)
for (const idx of topOrder) boardEl.append(createPitButton(idx))
boardEl.append(rightTreasuryEl)
for (const idx of bottomOrder) boardEl.append(createPitButton(idx))

function renderPebbles(container: HTMLElement, count: number, maxDots: number): void {
  const dots = Math.min(count, maxDots)
  let html = ''
  for (let i = 0; i < dots; i++) {
    html += `<span class="pebble${i % 3 === 1 ? ' alt' : ''}"></span>`
  }
  container.innerHTML = html
}

function updateTreasury(el: HTMLElement, idx: number, count: number, lastDest: number | undefined): void {
  el.querySelector<HTMLElement>('.count')!.textContent = String(count)
  renderPebbles(el.querySelector<HTMLElement>('.pebbles')!, count, 20)
  el.classList.toggle('last-to', lastDest === idx)
}

function draw(turn: Turn<View> | null) {
  const mine = !kampuse.watching && !!turn?.turn.includes(kampuse.me.side)
  const pits = turn?.view.pits ?? Array<number>(14).fill(0)

  playersEl.innerHTML = kampuse.players
    .map((p) => {
      const score = pits[p.side === 0 ? 6 : 13] ?? 0
      return `
      <div class="player${turn?.turn.includes(p.side) ? ' now' : ''}${p.in ? '' : ' gone'}">
        <img src="${escape(p.avatar)}" alt="">
        <div class="meta"><b>${escape(p.name)}</b><small>${p.side === kampuse.me.side ? say('you') : p.in ? '' : say('left')}</small></div>
        <span class="score">${score}</span>
      </div>`
    })
    .join('')

  if (!turn) return

  const lm = turn.view.lastMove
  updateTreasury(leftTreasuryEl, leftTreasuryIdx, pits[leftTreasuryIdx], lm?.last)
  updateTreasury(rightTreasuryEl, rightTreasuryIdx, pits[rightTreasuryIdx], lm?.last)

  const ownStart = bottomSide === 0 ? 0 : 7
  const ownEnd = bottomSide === 0 ? 5 : 12

  for (const [idx, btn] of pitButtons) {
    const count = pits[idx]
    const isOwn = idx >= ownStart && idx <= ownEnd
    const canPlay = mine && isOwn && count > 0
    btn.querySelector<HTMLElement>('.count')!.textContent = String(count)
    renderPebbles(btn.querySelector<HTMLElement>('.pebbles')!, count, 12)
    btn.disabled = !canPlay
    btn.className = [
      'pit',
      canPlay ? 'mine-open' : '',
      count === 0 ? 'empty' : '',
      lm?.pit === idx ? 'last-from' : '',
      lm?.last === idx ? 'last-to' : '',
    ]
      .filter(Boolean)
      .join(' ')
  }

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
  const lm = turn.view.lastMove
  let hint = ''
  if (lm?.extraTurn) hint = `<span class="hint">${say('extraTurn')}</span>`
  else if (lm && lm.captured > 0) hint = `<span class="hint">${say('captured', { count: String(lm.captured) })}</span>`

  if (mine) return say('yourTurn') + clock + hint
  const name = kampuse.players[turn.turn[0]]?.name ?? ''
  return (kampuse.watching ? `${say('watching')} · ` : '') + say('theirTurn', { name: escape(name) }) + clock + hint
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
