import { connect, type Turn } from '@kampuse/games-kit'
import type { Placement, View } from './rules'
import { BOARD_SIZE, LETTER_POINTS, TR_LETTERS, bonusAt } from './words'

const WORDS = {
  tr: {
    you: 'Sen',
    yourTurn: 'Sıra sende',
    theirTurn: '{name} oynuyor',
    won: '{name} kazandı! 🏆',
    youWon: 'Kazandın! 🏆',
    draw: 'Berabere!',
    watching: 'İzliyorsun',
    left: 'ayrıldı',
    bag: 'Torba',
    send: 'Gönder',
    clear: 'Geri Al',
    shuffle: 'Karıştır',
    pass: 'Pas',
    swap: 'Değiştir',
    swapDone: 'Onayla',
    leave: 'Masadan kalk',
    pickJoker: 'Joker harfini seç',
    passed: '{name} pas geçti',
    swapped: '{name} {word} taş değiştirdi',
    played: '{name}: {word} (+{pts})',
    swapPrompt: 'Değiştirmek istediğin taşları seç',
    'Invalid move.': 'Geçersiz hamle.',
    'Place at least one tile.': 'En az 1 taş yerleştir.',
    'Invalid tile placement.': 'Geçersiz taş yerleşimi.',
    'Square is already occupied.': 'O kare dolu.',
    'Choose a letter for the joker.': 'Joker için bir harf seç.',
    'Tiles must be in a single line.': 'Taşlar tek satır veya sütunda olmalı.',
    'First word must cover the center star.': 'İlk kelime ortadaki yıldızı kapatmalı.',
    'First word needs at least 2 letters.': 'İlk kelime en az 2 harfli olmalı.',
    'Word must connect to existing tiles.': 'Kelime mevcut taşlara bağlanmalı.',
    'Tiles cannot have gaps.': 'Taşlar arasında boşluk olamaz.',
    'Word must be at least 2 letters.': 'Kelime en az 2 harfli olmalı.',
    'Not in word list.': 'Kelime sözlükte yok.',
    'No tiles left in the bag.': 'Torbada taş kalmadı.',
    'Select tiles to swap.': 'Değiştirmek için taş seç.',
    'Not enough tiles in the bag.': 'Torbada yeterli taş yok.',
    'Not your turn.': 'Sıra sende değil.',
    'The game is over.': 'Oyun bitti.',
  },
  en: {
    you: 'You',
    yourTurn: 'Your turn',
    theirTurn: '{name} is playing',
    won: '{name} won! 🏆',
    youWon: 'You won! 🏆',
    draw: 'Draw!',
    watching: 'Watching',
    left: 'left',
    bag: 'Bag',
    send: 'Play',
    clear: 'Recall',
    shuffle: 'Shuffle',
    pass: 'Pass',
    swap: 'Swap',
    swapDone: 'Confirm',
    leave: 'Leave table',
    pickJoker: 'Pick joker letter',
    passed: '{name} passed',
    swapped: '{name} swapped {word} tiles',
    played: '{name}: {word} (+{pts})',
    swapPrompt: 'Select tiles to swap',
    'Invalid move.': 'Invalid move.',
    'Place at least one tile.': 'Place at least one tile.',
    'Invalid tile placement.': 'Invalid tile placement.',
    'Square is already occupied.': 'Square is already occupied.',
    'Choose a letter for the joker.': 'Choose a letter for the joker.',
    'Tiles must be in a single line.': 'Tiles must be in a single line.',
    'First word must cover the center star.': 'First word must cover the center star.',
    'First word needs at least 2 letters.': 'First word needs at least 2 letters.',
    'Word must connect to existing tiles.': 'Word must connect to existing tiles.',
    'Tiles cannot have gaps.': 'Tiles cannot have gaps.',
    'Word must be at least 2 letters.': 'Word must be at least 2 letters.',
    'Not in word list.': 'Not in word list.',
    'No tiles left in the bag.': 'No tiles left in the bag.',
    'Select tiles to swap.': 'Select tiles to swap.',
    'Not enough tiles in the bag.': 'Not enough tiles in the bag.',
    'Not your turn.': 'Not your turn.',
    'The game is over.': 'The game is over.',
  },
}

const kampuse = await connect<View>('kelimeyun')
const dict: Record<string, string> = WORDS[kampuse.lang] ?? WORDS.tr
const say = (key: string, vars: Record<string, string> = {}) =>
  (dict[key] ?? key).replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? '')

const app = document.getElementById('app')!
app.innerHTML = `
  <div class="top-bar">
    <div class="players"></div>
    <div class="bag-pill">${say('bag')}<b class="bag-count">95</b></div>
  </div>
  <div class="status-row">
    <div class="status-text"></div>
    <div class="last-play"></div>
  </div>
  <div class="board"></div>
  <div class="rack-wrap">
    <div class="rack"></div>
  </div>
  <div class="actions">
    <button type="button" class="btn primary send-btn">${say('send')}</button>
    <button type="button" class="btn clear-btn">${say('clear')}</button>
    <button type="button" class="btn shuffle-btn">${say('shuffle')}</button>
    <button type="button" class="btn pass-btn">${say('pass')}</button>
    <button type="button" class="btn swap-btn">${say('swap')}</button>
  </div>
  ${kampuse.watching ? '' : `<button type="button" class="leave">${say('leave')}</button>`}
  <div class="joker-modal" hidden>
    <div class="joker-card">
      <div class="joker-title">${say('pickJoker')}</div>
      <div class="joker-grid"></div>
    </div>
  </div>
`

const playersEl = app.querySelector<HTMLElement>('.players')!
const bagCountEl = app.querySelector<HTMLElement>('.bag-count')!
const statusEl = app.querySelector<HTMLElement>('.status-text')!
const lastPlayEl = app.querySelector<HTMLElement>('.last-play')!
const boardEl = app.querySelector<HTMLElement>('.board')!
const rackEl = app.querySelector<HTMLElement>('.rack')!
const sendBtn = app.querySelector<HTMLButtonElement>('.send-btn')!
const clearBtn = app.querySelector<HTMLButtonElement>('.clear-btn')!
const shuffleBtn = app.querySelector<HTMLButtonElement>('.shuffle-btn')!
const passBtn = app.querySelector<HTMLButtonElement>('.pass-btn')!
const swapBtn = app.querySelector<HTMLButtonElement>('.swap-btn')!
const jokerModal = app.querySelector<HTMLElement>('.joker-modal')!
const jokerGrid = app.querySelector<HTMLElement>('.joker-grid')!
app.querySelector('.leave')?.addEventListener('click', () => kampuse.leave())

let selectedRackIndex: number | null = null
let draft: Placement[] = []
let rackOrder: number[] = []
let swapMode = false
let swapIndices = new Set<number>()
let pendingJoker: { boardIndex: number; rackIndex: number } | null = null
let lastSeq = -1

const squares = Array.from({ length: BOARD_SIZE * BOARD_SIZE }, (_, idx) => {
  const btn = document.createElement('button')
  btn.type = 'button'
  btn.className = 'sq'
  btn.addEventListener('click', () => onSquareClick(idx))
  boardEl.append(btn)
  return btn
})

for (const letter of TR_LETTERS) {
  const btn = document.createElement('button')
  btn.type = 'button'
  btn.className = 'joker-btn'
  btn.textContent = letter
  btn.addEventListener('click', () => {
    if (!pendingJoker) return
    draft.push({ index: pendingJoker.boardIndex, rackIndex: pendingJoker.rackIndex, as: letter })
    pendingJoker = null
    jokerModal.hidden = true
    selectedRackIndex = null
    draw(kampuse.last)
  })
  jokerGrid.append(btn)
}

jokerModal.addEventListener('click', (e) => {
  if (e.target === jokerModal) {
    pendingJoker = null
    jokerModal.hidden = true
  }
})

function syncRackOrder(rackLen: number) {
  if (rackOrder.length !== rackLen || rackOrder.some((i) => i >= rackLen)) {
    rackOrder = Array.from({ length: rackLen }, (_, i) => i)
  }
}

function isMine(turn: Turn<View> | null): boolean {
  return !kampuse.watching && !!turn && !turn.over && turn.turn.includes(kampuse.me.side)
}

function onSquareClick(boardIndex: number) {
  const turn = kampuse.last
  if (!turn || !isMine(turn) || swapMode) return

  const draftIdx = draft.findIndex((d) => d.index === boardIndex)
  if (draftIdx !== -1) {
    draft.splice(draftIdx, 1)
    draw(turn)
    return
  }

  if (turn.view.board[boardIndex] !== null) return
  if (selectedRackIndex === null) return

  const tile = turn.view.rack[selectedRackIndex]
  if (tile === '*') {
    pendingJoker = { boardIndex, rackIndex: selectedRackIndex }
    jokerModal.hidden = false
    return
  }

  draft.push({ index: boardIndex, rackIndex: selectedRackIndex })
  selectedRackIndex = null
  draw(turn)
}

sendBtn.addEventListener('click', () => {
  if (draft.length === 0) return
  kampuse.move({ kind: 'place', tiles: draft })
})

clearBtn.addEventListener('click', () => {
  draft = []
  selectedRackIndex = null
  draw(kampuse.last)
})

shuffleBtn.addEventListener('click', () => {
  for (let i = rackOrder.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const t = rackOrder[i]
    rackOrder[i] = rackOrder[j]
    rackOrder[j] = t
  }
  draw(kampuse.last)
})

passBtn.addEventListener('click', () => {
  draft = []
  selectedRackIndex = null
  swapMode = false
  swapIndices.clear()
  kampuse.move({ kind: 'pass' })
})

swapBtn.addEventListener('click', () => {
  const turn = kampuse.last
  if (!turn || !isMine(turn)) return
  if (!swapMode) {
    draft = []
    selectedRackIndex = null
    swapMode = true
    swapIndices.clear()
    showToast(say('swapPrompt'))
    draw(turn)
    return
  }
  if (swapIndices.size === 0) {
    swapMode = false
    draw(turn)
    return
  }
  const indices = Array.from(swapIndices)
  swapMode = false
  swapIndices.clear()
  kampuse.move({ kind: 'swap', rackIndices: indices })
})

function draw(turn: Turn<View> | null) {
  const mine = isMine(turn)

  if (turn && turn.seq !== lastSeq) {
    lastSeq = turn.seq
    draft = []
    selectedRackIndex = null
    swapMode = false
    swapIndices.clear()
    rackOrder = Array.from({ length: turn.view.rack.length }, (_, i) => i)
  }

  playersEl.innerHTML = kampuse.players
    .map((p) => {
      const score = turn?.view.scores[p.side] ?? 0
      const active = turn?.view.active[p.side] ?? true
      const now = !!turn && !turn.over && turn.turn.includes(p.side)
      return `
        <div class="player${now ? ' now' : ''}${active && p.in ? '' : ' out'}">
          <img src="${escape(p.avatar)}" alt="" />
          <div class="player-meta">
            <span class="player-name">${escape(p.name)}${p.side === kampuse.me.side ? ` (${say('you')})` : ''}</span>
            <span class="player-score">${score}</span>
          </div>
        </div>`
    })
    .join('')

  if (!turn) return

  bagCountEl.textContent = String(turn.view.bagCount)

  const last = turn.view.history[turn.view.history.length - 1]
  if (last) {
    const actor = escape(kampuse.players[last.side]?.name ?? '')
    if (last.kind === 'place') lastPlayEl.textContent = say('played', { name: actor, word: last.word, pts: String(last.points) })
    else if (last.kind === 'swap') lastPlayEl.textContent = say('swapped', { name: actor, word: last.word })
    else lastPlayEl.textContent = say('passed', { name: actor })
  } else {
    lastPlayEl.textContent = ''
  }

  const lastSet = new Set(turn.view.lastPlacements)
  const draftMap = new Map(draft.map((d) => [d.index, d]))

  for (let idx = 0; idx < squares.length; idx++) {
    const sq = squares[idx]
    const r = Math.floor(idx / BOARD_SIZE)
    const c = idx % BOARD_SIZE
    const bonus = bonusAt(r, c)
    const cell = turn.view.board[idx]
    const d = draftMap.get(idx)

    if (cell) {
      sq.className = `sq filled${lastSet.has(idx) ? ' last' : ''}${cell.blank ? ' blank' : ''}`
      sq.innerHTML = `<span class="t-let">${escape(cell.letter)}</span><span class="t-pts">${cell.points}</span>`
    } else if (d) {
      const raw = turn.view.rack[d.rackIndex]
      const letter = d.as ?? raw
      const pts = raw === '*' ? 0 : LETTER_POINTS[letter] ?? 0
      sq.className = `sq draft${raw === '*' ? ' blank' : ''}`
      sq.innerHTML = `<span class="t-let">${escape(letter)}</span><span class="t-pts">${pts}</span>`
    } else {
      const cls = bonus === 'K3' ? 'k3' : bonus === 'K2' ? 'k2' : bonus === 'H3' ? 'h3' : bonus === 'H2' ? 'h2' : bonus === 'STAR' ? 'star' : ''
      sq.className = `sq ${cls}`
      sq.textContent = bonus === 'STAR' ? '★' : bonus ?? ''
    }
  }

  syncRackOrder(turn.view.rack.length)
  const usedRack = new Set(draft.map((d) => d.rackIndex))

  if (kampuse.watching) {
    rackEl.innerHTML = `<div class="rack-empty">${say('watching')}</div>`
  } else {
    rackEl.innerHTML = ''
    for (const rackIdx of rackOrder) {
      const letter = turn.view.rack[rackIdx]
      const btn = document.createElement('button')
      btn.type = 'button'
      const isUsed = usedRack.has(rackIdx)
      const isSel = !swapMode && selectedRackIndex === rackIdx
      const isSwapSel = swapMode && swapIndices.has(rackIdx)
      btn.className = `rack-tile${isUsed ? ' used' : ''}${isSel ? ' selected' : ''}${isSwapSel ? ' swap-sel' : ''}`
      btn.innerHTML = `${letter === '*' ? '★' : escape(letter)}<span class="r-pts">${LETTER_POINTS[letter] ?? 0}</span>`
      btn.addEventListener('click', () => {
        if (!mine || isUsed) return
        if (swapMode) {
          if (swapIndices.has(rackIdx)) swapIndices.delete(rackIdx)
          else swapIndices.add(rackIdx)
          draw(turn)
          return
        }
        selectedRackIndex = selectedRackIndex === rackIdx ? null : rackIdx
        draw(turn)
      })
      rackEl.append(btn)
    }
  }

  sendBtn.disabled = !mine || draft.length === 0 || swapMode
  clearBtn.disabled = !mine || draft.length === 0
  shuffleBtn.disabled = kampuse.watching || turn.view.rack.length < 2
  passBtn.disabled = !mine
  swapBtn.disabled = !mine || turn.view.bagCount === 0
  swapBtn.textContent = swapMode ? say('swapDone') : say('swap')
  swapBtn.className = `btn swap-btn${swapMode ? ' warn' : ''}`

  updateClock(turn, mine)
}

function updateClock(turn: Turn<View>, mine: boolean) {
  if (turn.over) {
    const [winner] = turn.over.winners
    if (winner === undefined) statusEl.textContent = say('draw')
    else statusEl.textContent = winner === kampuse.me.side ? say('youWon') : say('won', { name: kampuse.players[winner]?.name ?? '' })
    return
  }
  const secs = turn.ends === null ? null : Math.max(0, Math.ceil((turn.ends - Date.now()) / 1000))
  const urgent = secs !== null && secs <= 8
  const clock = secs === null ? '' : `<span class="clock${urgent ? ' urgent' : ''}">${secs}s</span>`
  if (mine) {
    statusEl.innerHTML = say('yourTurn') + clock
  } else {
    const name = kampuse.players[turn.turn[0]]?.name ?? ''
    statusEl.innerHTML = (kampuse.watching ? `${say('watching')} · ` : '') + say('theirTurn', { name: escape(name) }) + clock
  }
}

function escape(text: string) {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
}

let toastTimer = 0
function showToast(msg: string) {
  document.querySelector('.toast')?.remove()
  const toast = document.createElement('div')
  toast.className = 'toast'
  toast.textContent = msg
  document.body.append(toast)
  clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => toast.remove(), 2000)
}

kampuse.on('refused', (reason) => showToast(say(reason)))
kampuse.on('view', draw)
kampuse.on('players', () => draw(kampuse.last))
setInterval(() => {
  if (kampuse.last && !kampuse.last.over) {
    updateClock(kampuse.last, isMine(kampuse.last))
  }
}, 500)

draw(kampuse.last)
