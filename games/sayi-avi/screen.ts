import { connect, type Turn } from '@kampuse/games-kit'
import type { GuessEntry, View } from './rules'

const WORDS = {
  tr: {
    you: 'Sen',
    yourTurn: 'Sıra sende',
    theirTurn: '{name} tahmin yapıyor',
    won: '{name} kazandı!',
    youWon: 'Kazandın! 🎉',
    draw: 'Berabere!',
    watching: 'İzliyorsun',
    left: 'ayrıldı',
    leave: 'Masadan kalk',
    mySecret: 'Senin Sayın',
    oppSecret: 'Rakibin Sayısı',
    secrets: 'Gizli Sayılar',
    noGuesses: 'Henüz tahmin yok',
    submit: 'Tahmin Et',
    'Invalid guess.': 'Rakamları farklı 4 haneli sayı gir (ilk hane 1-9).',
    'Not your turn.': 'Sıra sende değil.',
    'The game is over.': 'Oyun bitti.',
  },
  en: {
    you: 'You',
    yourTurn: 'Your turn',
    theirTurn: '{name} is guessing',
    won: '{name} won!',
    youWon: 'You won! 🎉',
    draw: 'Draw!',
    watching: 'Watching',
    left: 'left',
    leave: 'Leave table',
    mySecret: 'Your Number',
    oppSecret: 'Opponent',
    secrets: 'Secret Numbers',
    noGuesses: 'No guesses yet',
    submit: 'Guess',
    'Invalid guess.': 'Enter 4 distinct digits (first 1-9).',
    'Not your turn.': 'Not your turn.',
    'The game is over.': 'The game is over.',
  },
}

const kampuse = await connect<View>('sayi-avi')
const words: Record<string, string> = WORDS[kampuse.lang] ?? WORDS.tr
const say = (key: string, vars: Record<string, string> = {}) =>
  (words[key] ?? key).replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? '')

let input = ''
let lastHistoryLen = -1

const app = document.getElementById('app')!
app.innerHTML = `
  <div class="players"></div>
  <div class="secret-bar"></div>
  <div class="status"></div>
  <div class="histories"></div>
  <div class="controls">
    <div class="slots"></div>
    <div class="keypad"></div>
  </div>
  ${kampuse.watching ? '' : `<button class="leave" type="button">${say('leave')}</button>`}
`

const playersEl = app.querySelector<HTMLElement>('.players')!
const secretBarEl = app.querySelector<HTMLElement>('.secret-bar')!
const statusEl = app.querySelector<HTMLElement>('.status')!
const historiesEl = app.querySelector<HTMLElement>('.histories')!
const controlsEl = app.querySelector<HTMLElement>('.controls')!
const slotsEl = app.querySelector<HTMLElement>('.slots')!
const keypadEl = app.querySelector<HTMLElement>('.keypad')!
app.querySelector('.leave')?.addEventListener('click', () => kampuse.leave())

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'back', '0', 'submit'] as const
const keyButtons = new Map<string, HTMLButtonElement>()

for (const key of KEYS) {
  const btn = document.createElement('button')
  btn.type = 'button'
  btn.className = `key${key === 'submit' ? ' key-submit' : key === 'back' ? ' key-back' : ''}`
  btn.textContent = key === 'back' ? '⌫' : key === 'submit' ? say('submit') : key
  btn.addEventListener('click', () => handleKey(key))
  keypadEl.append(btn)
  keyButtons.set(key, btn)
}

function canTapDigit(d: string): boolean {
  if (input.length >= 4) return false
  if (input.length === 0 && d === '0') return false
  return !input.includes(d)
}

function handleKey(key: string) {
  const turn = kampuse.last
  const mine = !kampuse.watching && !!turn && !turn.over && turn.turn.includes(kampuse.me.side)
  if (!mine) return

  if (key === 'back') {
    input = input.slice(0, -1)
    renderInput(true)
    return
  }
  if (key === 'submit') {
    if (input.length === 4) {
      kampuse.move({ guess: input })
    }
    return
  }
  if (canTapDigit(key)) {
    input += key
    renderInput(true)
  }
}

window.addEventListener('keydown', (e) => {
  if (e.key >= '0' && e.key <= '9') handleKey(e.key)
  else if (e.key === 'Backspace') handleKey('back')
  else if (e.key === 'Enter') handleKey('submit')
})

function renderInput(mine: boolean) {
  slotsEl.innerHTML = Array.from({ length: 4 }, (_, i) => {
    const ch = input[i] ?? ''
    return `<div class="slot${ch ? ' filled' : ''}">${ch}</div>`
  }).join('')

  for (const [key, btn] of keyButtons) {
    if (!mine) {
      btn.disabled = true
    } else if (key === 'back') {
      btn.disabled = input.length === 0
    } else if (key === 'submit') {
      btn.disabled = input.length !== 4
    } else {
      btn.disabled = !canTapDigit(key)
    }
  }
}

function renderHistoryCol(entries: GuessEntry[], playerIndex: number, isMe: boolean): string {
  const player = kampuse.players[playerIndex]
  const title = isMe ? say('you') : escape(player?.name ?? `P${playerIndex + 1}`)
  const rows =
    entries.length === 0
      ? `<div class="empty">${say('noGuesses')}</div>`
      : [...entries]
          .reverse()
          .map((e, idx) => {
            const num = entries.length - idx
            return `
              <div class="guess-row${e.plus === 4 ? ' solved' : ''}">
                <span class="g-num">#${num}</span>
                <span class="g-val">${e.guess}</span>
                <span class="badges">
                  <span class="badge plus">+${e.plus}</span>
                  <span class="badge minus">-${e.minus}</span>
                </span>
              </div>`
          })
          .join('')
  return `
    <div class="history-col${isMe ? ' mine' : ''}">
      <div class="col-head">${title} <span>(${entries.length})</span></div>
      <div class="col-list">${rows}</div>
    </div>`
}

function draw(turn: Turn<View> | null) {
  const mySide = kampuse.me.side
  const mine = !kampuse.watching && !!turn && !turn.over && turn.turn.includes(mySide)

  if (turn && !kampuse.watching && (mySide === 0 || mySide === 1)) {
    const len = turn.view.history[mySide].length
    if (len !== lastHistoryLen) {
      lastHistoryLen = len
      input = ''
    }
  }

  playersEl.innerHTML = kampuse.players
    .map((p) => {
      const count = turn?.view.history[p.side]?.length ?? 0
      const max = turn?.view.maxGuesses ?? 20
      return `
        <div class="player${turn?.turn.includes(p.side) ? ' now' : ''}${p.in ? '' : ' gone'}">
          <img src="${escape(p.avatar)}" alt="" />
          <div class="p-info">
            <b>${escape(p.name)}</b>
            <small>${p.side === mySide && !kampuse.watching ? say('you') : p.in ? `${count}/${max}` : say('left')}</small>
          </div>
          ${p.side === mySide && !kampuse.watching ? `<span class="p-count">${count}/${max}</span>` : ''}
        </div>`
    })
    .join('')

  if (!turn) return

  const { mySecret, secrets, history } = turn.view
  if (secrets) {
    if (!kampuse.watching && (mySide === 0 || mySide === 1)) {
      const oppSide = mySide === 0 ? 1 : 0
      secretBarEl.innerHTML = `
        <span class="secret-pill">${say('mySecret')}: <b>${secrets[mySide]}</b></span>
        <span class="secret-pill opp">${say('oppSecret')}: <b>${secrets[oppSide]}</b></span>`
    } else {
      secretBarEl.innerHTML = `
        <span class="secret-pill">${escape(kampuse.players[0]?.name ?? 'P1')}: <b>${secrets[0]}</b></span>
        <span class="secret-pill opp">${escape(kampuse.players[1]?.name ?? 'P2')}: <b>${secrets[1]}</b></span>`
    }
  } else if (mySecret) {
    secretBarEl.innerHTML = `<span class="secret-pill">${say('mySecret')}: <b>${mySecret}</b></span>`
  } else {
    secretBarEl.innerHTML = `<span class="secret-pill muted">${say('watching')}</span>`
  }

  historiesEl.innerHTML =
    renderHistoryCol(history[0], 0, !kampuse.watching && mySide === 0) +
    renderHistoryCol(history[1], 1, !kampuse.watching && mySide === 1)

  controlsEl.classList.toggle('hidden', kampuse.watching || !!turn.over)
  renderInput(mine)
  statusEl.innerHTML = statusText(turn, mine)
}

function statusText(turn: Turn<View>, mine: boolean): string {
  if (turn.over) {
    const [winner] = turn.over.winners
    if (winner === undefined) return say('draw')
    return !kampuse.watching && winner === kampuse.me.side
      ? say('youWon')
      : say('won', { name: escape(kampuse.players[winner]?.name ?? '') })
  }
  const clock =
    turn.ends === null
      ? ''
      : ` <span class="clock">${Math.max(0, Math.ceil((turn.ends - Date.now()) / 1000))}s</span>`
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
  toastTimer = window.setTimeout(() => toast.remove(), 2000)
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
