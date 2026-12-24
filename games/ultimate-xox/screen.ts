// Ultimate XOX screen: draws the view Kampuse sends and taps a square as a move. The rules decide.
import { connect, type Turn } from '@kampuse/games-kit'
import type { View } from './rules'

const WORDS = {
  tr: {
    you: 'Sen', yourTurn: 'Sıra sende', theirTurn: '{name} oynuyor', won: '{name} kazandı!', youWon: 'Kazandın! 🎉', draw: 'Berabere',
    watching: 'İzliyorsun', left: 'kalktı', leave: 'Masadan kalk',
    free: 'İstediğin açık tahtaya oyna', forced: 'Vurgulanan tahtaya oyna',
    how: 'Nasıl oynanır', close: 'Anladım', help: 'Nasıl oynanır', next: 'İleri', prev: 'Geri',
    step1: 'İlk hamlede boş bir kareye koy.',
    step2: 'Koyduğun kare, rakibi aynı tahtaya gönderir.',
    step3: 'Üçlü yapınca o kutu senin olur. Kapalı tahtaya gelirsen başka açık tahtaya oyna.',
    step4: 'Büyük tahtada üç kutu yan yana gelince kazanırsın.',
    exampleMove: 'X sağ üste oynadı',
    exampleSend: 'O sağ üst tahtaya gider',
    exampleTake: 'Üç X yan yana: kutu senin',
    exampleWin: 'Üç kutu yan yana: X kazandı',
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
    how: 'How to play', close: 'Got it', help: 'How to play', next: 'Next', prev: 'Back',
    step1: 'On the first move, mark any empty square.',
    step2: 'That square sends the other player to the matching board.',
    step3: 'Three in a row takes that board. If it is closed, play on any open board.',
    step4: 'Three claimed boards in a row win the game.',
    exampleMove: 'X plays top right',
    exampleSend: 'O goes to that board',
    exampleTake: 'Three X in a row: the board is yours',
    exampleWin: 'Three boards in a row: X wins',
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
  <div class="top"><button class="help" type="button" aria-label="${say('help')}">?</button></div>
  <div class="players"></div>
  <div class="status"></div>
  <div class="hint"></div>
  <div class="board"></div>
  ${kampuse.watching ? '' : `<button class="leave">${say('leave')}</button>`}
  <div class="sheet" hidden>
    <section class="panel" role="dialog" aria-modal="true" aria-labelledby="how-title">
      <h2 id="how-title">${say('how')}</h2>
      <div class="pager">
        <div class="track">
          <article class="slide">
            <p>${say('step1')}</p>
            <div class="demo" data-demo="move"></div>
            <small>${say('exampleMove')}</small>
          </article>
          <article class="slide">
            <p>${say('step2')}</p>
            <div class="demo" data-demo="send"></div>
            <small>${say('exampleSend')}</small>
          </article>
          <article class="slide">
            <p>${say('step3')}</p>
            <div class="demo" data-demo="take"></div>
            <small>${say('exampleTake')}</small>
          </article>
          <article class="slide">
            <p>${say('step4')}</p>
            <div class="demo" data-demo="win"></div>
            <small>${say('exampleWin')}</small>
          </article>
        </div>
      </div>
      <div class="dots" aria-hidden="true"></div>
      <div class="pager-nav">
        <button class="prev" type="button">${say('prev')}</button>
        <button class="next" type="button">${say('next')}</button>
      </div>
    </section>
  </div>`
const playersEl = app.querySelector<HTMLElement>('.players')!
const statusEl = app.querySelector<HTMLElement>('.status')!
const hintEl = app.querySelector<HTMLElement>('.hint')!
const boardEl = app.querySelector<HTMLElement>('.board')!
const sheetEl = app.querySelector<HTMLElement>('.sheet')!
app.querySelector('.leave')?.addEventListener('click', () => kampuse.leave())
const trackEl = app.querySelector<HTMLElement>('.track')!
const dotsEl = app.querySelector<HTMLElement>('.dots')!
const prevBtn = app.querySelector<HTMLButtonElement>('.prev')!
const nextBtn = app.querySelector<HTMLButtonElement>('.next')!
const slides = app.querySelectorAll('.slide').length
let page = 0
let dragX = 0

function showPage(next: number) {
  page = Math.max(0, Math.min(slides - 1, next))
  trackEl.style.transform = `translateX(-${page * 100}%)`
  dotsEl.replaceChildren(...Array.from({ length: slides }, (_, i) => {
    const dot = document.createElement('span')
    if (i === page) dot.className = 'on'
    return dot
  }))
  prevBtn.disabled = page === 0
  nextBtn.textContent = page === slides - 1 ? say('close') : say('next')
}

function openHelp() {
  showPage(0)
  sheetEl.hidden = false
}
function closeHelp() { sheetEl.hidden = true }

app.querySelector('.help')?.addEventListener('click', openHelp)
prevBtn.addEventListener('click', () => showPage(page - 1))
nextBtn.addEventListener('click', () => { if (page === slides - 1) closeHelp(); else showPage(page + 1) })
sheetEl.addEventListener('click', (event) => { if (event.target === sheetEl) closeHelp() })
trackEl.addEventListener('pointerdown', (event) => { dragX = event.clientX })
trackEl.addEventListener('pointerup', (event) => {
  const dx = event.clientX - dragX
  if (dx < -40) showPage(page + 1)
  if (dx > 40) showPage(page - 1)
})
showPage(0)

function paintDemo(host: HTMLElement, kind: string) {
  host.replaceChildren()
  for (let board = 0; board < 9; board++) {
    const mini = document.createElement('div')
    mini.className = 'demo-mini'
    if (kind === 'send' && board === 2) mini.classList.add('forced')
    if (kind === 'take' && board === 0) mini.classList.add('lined')
    if (kind === 'win' && board < 3) {
      mini.classList.add('won')
      const big = document.createElement('span')
      big.className = 'demo-big'
      big.textContent = 'X'
      mini.append(big)
    } else {
      for (let cell = 0; cell < 9; cell++) {
        const square = document.createElement('span')
        square.className = 'demo-cell'
        const showMove = (kind === 'move' || kind === 'send') && board === 0 && cell === 2
        const showLine = kind === 'take' && board === 0 && cell < 3
        if (showMove || showLine) {
          square.classList.add('x')
          square.textContent = 'X'
        }
        mini.append(square)
      }
    }
    host.append(mini)
  }
}
app.querySelectorAll<HTMLElement>('.demo').forEach((demo) => paintDemo(demo, demo.dataset.demo ?? ''))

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
