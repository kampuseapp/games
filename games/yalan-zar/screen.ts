import { connect, type Turn } from '@kampuse/games-kit'
import type { Bid, View } from './rules'

const WORDS = {
  tr: {
    you: 'Sen',
    yourTurn: 'Sıra sende',
    theirTurn: '{name} oynuyor',
    won: '{name} kazandı!',
    youWon: 'Kazandın! 🎉',
    draw: 'Berabere',
    watching: 'İzliyorsun',
    eliminated: 'Elendi',
    left: 'kalktı',
    leave: 'Masadan kalk',
    joker: '1 = Joker',
    round: 'Tur {n}',
    currentBid: 'Mevcut İddia',
    noBid: 'Henüz iddia yok — ilk tahmini yap!',
    bidBy: '{name} iddia etti',
    myDice: 'Senin Zarların',
    hiddenFromOthers: 'Diğerlerinden gizli',
    noDiceLeft: 'Zarın kalmadı',
    qtyLabel: 'Adet (Toplam {total} zar)',
    bidBtn: 'İddia Et',
    liarBtn: 'Yalan!',
    revealTrue: '{challenger} "Yalan!" dedi • {actual} tane çıktı — {loser} 1 zar kaybetti',
    revealFalse: '{challenger} "Yalan!" dedi • Sadece {actual} tane çıktı — {loser} 1 zar kaybetti',
    revealOut: ' ({loser} elendi!)',
    'Invalid move.': 'Geçersiz hamle.',
    'No bid to challenge.': 'İtiraz edilecek iddia yok.',
    'Invalid bid.': 'Geçersiz iddia.',
    'Invalid quantity.': 'Geçersiz zar adedi.',
    'Bid must be higher.': 'İddia öncekinden yüksek olmalı.',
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
    eliminated: 'Eliminated',
    left: 'left',
    leave: 'Leave the table',
    joker: '1 = Wild',
    round: 'Round {n}',
    currentBid: 'Current Bid',
    noBid: 'No bid yet — make the opening bid!',
    bidBy: 'Bid by {name}',
    myDice: 'Your Dice',
    hiddenFromOthers: 'Hidden from others',
    noDiceLeft: 'No dice left',
    qtyLabel: 'Count ({total} dice in play)',
    bidBtn: 'Place Bid',
    liarBtn: 'Liar!',
    revealTrue: '{challenger} called Liar! • Found {actual} — {loser} lost 1 die',
    revealFalse: '{challenger} called Liar! • Only {actual} found — {loser} lost 1 die',
    revealOut: ' ({loser} eliminated!)',
    'Invalid move.': 'Invalid move.',
    'No bid to challenge.': 'No bid to challenge.',
    'Invalid bid.': 'Invalid bid.',
    'Invalid quantity.': 'Invalid quantity.',
    'Bid must be higher.': 'Bid must be higher.',
    'Not your turn.': 'Not your turn.',
    'The game is over.': 'The game is over.',
  },
}

// 3x3 grid positions (1..9) for die faces 1..6.
const PIPS: Record<number, number[]> = {
  1: [5],
  2: [3, 7],
  3: [3, 5, 7],
  4: [1, 3, 7, 9],
  5: [1, 3, 5, 7, 9],
  6: [1, 3, 4, 6, 7, 9],
}

const kampuse = await connect<View>('yalan-zar')
const words: Record<string, string> = WORDS[kampuse.lang]
const say = (key: string, vars: Record<string, string | number> = {}) =>
  (words[key] ?? key).replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ''))

const app = document.getElementById('app')!
app.innerHTML = `
  <div class="players"></div>
  <div class="meta-bar">
    <div class="status"></div>
    <span class="joker-pill">${say('joker')}</span>
  </div>
  <div class="reveal-slot"></div>
  <div class="bid-card"></div>
  <div class="hand-card"></div>
  <div class="controls"></div>
  ${kampuse.watching ? '' : `<button type="button" class="leave">${say('leave')}</button>`}
`

const playersEl = app.querySelector<HTMLElement>('.players')!
const statusEl = app.querySelector<HTMLElement>('.status')!
const revealEl = app.querySelector<HTMLElement>('.reveal-slot')!
const bidEl = app.querySelector<HTMLElement>('.bid-card')!
const handEl = app.querySelector<HTMLElement>('.hand-card')!
const controlsEl = app.querySelector<HTMLElement>('.controls')!
app.querySelector('.leave')?.addEventListener('click', () => kampuse.leave())

let selectedQty = 1
let selectedFace = 2
let lastBidKey = ''

function escape(text: string): string {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
}

function renderDie(face: number, small = false): string {
  const pips = PIPS[face] ?? []
  const cells = Array.from({ length: 9 }, (_, idx) => (pips.includes(idx + 1) ? '<span class="pip"></span>' : '<span></span>')).join('')
  return `<div class="die${small ? ' sm' : ''}${face === 1 ? ' wild' : ''}" aria-label="${face}">${cells}</div>`
}

function isBidValid(qty: number, face: number, bid: Bid | null, total: number): boolean {
  if (qty < 1 || qty > total || face < 1 || face > 6) return false
  if (!bid) return true
  return qty > bid.qty || (qty === bid.qty && face > bid.face)
}

function syncPickerDefaults(view: View): void {
  const key = view.bid ? `${view.round}:${view.bid.qty}:${view.bid.face}:${view.bid.by}` : `${view.round}:none`
  if (key !== lastBidKey) {
    lastBidKey = key
    if (!view.bid) {
      selectedQty = 1
      selectedFace = 2
    } else if (view.bid.face < 6) {
      selectedQty = view.bid.qty
      selectedFace = view.bid.face + 1
    } else {
      selectedQty = Math.min(view.totalDice, view.bid.qty + 1)
      selectedFace = 1
    }
  }
  selectedQty = Math.max(1, Math.min(Math.max(1, view.totalDice), selectedQty))
}

function statusText(turn: Turn<View>, mine: boolean): string {
  if (turn.over) {
    const [winner] = turn.over.winners
    if (winner === undefined) return say('draw')
    return winner === kampuse.me.side ? say('youWon') : say('won', { name: escape(kampuse.players[winner]?.name ?? '') })
  }
  const clock = turn.ends === null ? '' : ` <span class="clock">${Math.max(0, Math.ceil((turn.ends - Date.now()) / 1000))}</span>`
  if (mine) return say('yourTurn') + clock
  const name = kampuse.players[turn.turn[0]]?.name ?? ''
  return (kampuse.watching ? `${say('watching')} · ` : '') + say('theirTurn', { name: escape(name) }) + clock
}

function renderReveal(view: View): string {
  const lr = view.lastRound
  if (!lr) return ''
  const challenger = escape(kampuse.players[lr.challenger]?.name ?? '')
  const loser = escape(kampuse.players[lr.loser]?.name ?? '')
  const bidCaught = lr.actual < lr.bid.qty
  const headline =
    say(bidCaught ? 'revealFalse' : 'revealTrue', { challenger, actual: lr.actual, loser }) +
    (lr.eliminated ? say('revealOut', { loser }) : '')
  const hands = lr.dice
    .map((hand, side) => {
      if (hand.length === 0) return ''
      const name = escape(kampuse.players[side]?.name ?? '')
      const diceHtml = hand.map((d) => `<span class="mini-die${d === 1 ? ' wild' : ''}">${d}</span>`).join('')
      return `<span class="reveal-hand"><span>${name}:</span>${diceHtml}</span>`
    })
    .filter(Boolean)
    .join('')
  return `
    <div class="reveal-banner${bidCaught ? ' caught' : ''}">
      <div class="reveal-head">${headline}</div>
      <div class="reveal-hands">${hands}</div>
    </div>`
}

function draw(turn: Turn<View> | null): void {
  const view = turn?.view
  const mine = !kampuse.watching && !!turn?.turn.includes(kampuse.me.side)

  playersEl.innerHTML = kampuse.players
    .map((p) => {
      const count = view ? view.diceCounts[p.side] ?? 0 : 5
      const out = view ? view.eliminated[p.side] : !p.in
      const sub = p.side === kampuse.me.side ? say('you') : !p.in ? say('left') : out ? say('eliminated') : ''
      return `
        <div class="player${turn?.turn.includes(p.side) ? ' now' : ''}${out || !p.in ? ' gone' : ''}">
          <img src="${escape(p.avatar)}" alt="">
          <div class="player-info"><b>${escape(p.name)}</b><small>${sub}</small></div>
          <span class="dice-badge">🎲 ${count}</span>
        </div>`
    })
    .join('')

  if (!turn || !view) return
  syncPickerDefaults(view)

  statusEl.innerHTML = statusText(turn, mine)
  revealEl.innerHTML = renderReveal(view)

  if (view.bid) {
    const bidder = escape(kampuse.players[view.bid.by]?.name ?? '')
    bidEl.innerHTML = `
      <span class="bid-label">${say('currentBid')} · ${say('round', { n: view.round })}</span>
      <div class="bid-main"><span>${view.bid.qty} ×</span>${renderDie(view.bid.face, true)}</div>
      <span class="bid-by">${say('bidBy', { name: bidder })}</span>`
  } else {
    bidEl.innerHTML = `
      <span class="bid-label">${say('currentBid')} · ${say('round', { n: view.round })}</span>
      <div class="bid-empty">${say('noBid')}</div>`
  }

  if (kampuse.watching) {
    handEl.innerHTML = `<div class="hand-empty">${say('watching')}</div>`
  } else if (view.myDice.length === 0) {
    handEl.innerHTML = `<div class="hand-empty">${say('noDiceLeft')}</div>`
  } else {
    handEl.innerHTML = `
      <div class="hand-head"><span>${say('myDice')}</span><span>${say('hiddenFromOthers')}</span></div>
      <div class="dice-row">${view.myDice.map((d) => renderDie(d)).join('')}</div>`
  }

  renderControls(turn, view, mine)
}

function renderControls(turn: Turn<View>, view: View, mine: boolean): void {
  if (kampuse.watching || turn.over) {
    controlsEl.style.display = 'none'
    return
  }
  controlsEl.style.display = ''
  const canAct = mine && !view.eliminated[kampuse.me.side]
  const canBid = canAct && isBidValid(selectedQty, selectedFace, view.bid, view.totalDice)
  const canLiar = canAct && view.bid !== null
  const minQty = view.bid ? view.bid.qty : 1

  controlsEl.innerHTML = `
    <div class="qty-row">
      <span class="qty-label">${say('qtyLabel', { total: view.totalDice })}</span>
      <div class="qty-stepper">
        <button type="button" class="step-btn" data-step="-1" ${!canAct || selectedQty <= minQty ? 'disabled' : ''}>−</button>
        <span class="qty-val">${selectedQty}</span>
        <button type="button" class="step-btn" data-step="1" ${!canAct || selectedQty >= view.totalDice ? 'disabled' : ''}>+</button>
      </div>
    </div>
    <div class="face-row">
      ${[1, 2, 3, 4, 5, 6]
        .map(
          (f) =>
            `<button type="button" class="face-btn${selectedFace === f ? ' selected' : ''}" data-face="${f}" ${!canAct ? 'disabled' : ''}>${renderDie(f, true)}</button>`,
        )
        .join('')}
    </div>
    <div class="action-row">
      <button type="button" class="btn btn-bid" ${canBid ? '' : 'disabled'}>${say('bidBtn')}</button>
      <button type="button" class="btn btn-liar" ${canLiar ? '' : 'disabled'}>${say('liarBtn')}</button>
    </div>`

  controlsEl.querySelectorAll<HTMLButtonElement>('.step-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const delta = Number(btn.dataset.step)
      selectedQty = Math.max(minQty, Math.min(view.totalDice, selectedQty + delta))
      renderControls(turn, view, mine)
    })
  })

  controlsEl.querySelectorAll<HTMLButtonElement>('.face-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedFace = Number(btn.dataset.face)
      renderControls(turn, view, mine)
    })
  })

  controlsEl.querySelector<HTMLButtonElement>('.btn-bid')?.addEventListener('click', () => {
    kampuse.move({ kind: 'bid', qty: selectedQty, face: selectedFace })
  })

  controlsEl.querySelector<HTMLButtonElement>('.btn-liar')?.addEventListener('click', () => {
    kampuse.move({ kind: 'liar' })
  })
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
    (statusEl.innerHTML = statusText(kampuse.last, !kampuse.watching && kampuse.last.turn.includes(kampuse.me.side))),
  500,
)
draw(kampuse.last)
