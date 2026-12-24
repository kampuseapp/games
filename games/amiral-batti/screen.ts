// Amiral Battı screen: draws the view Kampuse sends. The rules hide the enemy fleet and judge every move.
import { connect, type Turn } from '@kampuse/games-kit'
import type { Dir, Move, View } from './rules'

const WORDS = {
  tr: {
    you: 'Sen', yourTurn: 'Sıra sende', theirTurn: '{name} oynuyor', won: '{name} kazandı!', youWon: 'Kazandın! 🎉',
    watching: 'İzliyorsun', left: 'kalktı', leave: 'Masadan kalk',
    how: 'Nasıl oynanır', close: 'Anladım', help: 'Nasıl oynanır', next: 'İleri', prev: 'Geri',
    place: 'Gemiyi sürükle, dokununca döner', placing: 'Filolar yerleştiriliyor', wait: 'Rakip filosunu yerleştiriyor',
    fire: 'Rakip sularında bir kare seç', again: 'İsabet! Bir kez daha ateş et',
    waters: 'Rakip suları', fleet: 'Filon', rotate: 'Döndür', random: 'Rastgele', ready: 'Hazırım',
    miss: 'Iska', hit: 'İsabet', sunk: 'Gemi battı',
    step1: 'Gemiyi sürükleyip ızgaraya bırak. Üstüne dokununca döner.',
    step2: 'İkiniz de hazır olunca savaş başlar. Rakibin gemileri gizlidir.',
    step3: 'Sırayla bir kareye ateş et. Iska sırayı verir.',
    step4: 'İsabet edersen bir kez daha ateş edersin.',
    step5: 'Bir geminin tüm kareleri vurulunca batar. Bütün filoyu batıran kazanır.',
    examplePlace: 'Gemiyi bırak, dokununca döner',
    exampleHide: 'Karşı taraf boş deniz görür',
    exampleFire: 'Bu atış ıska',
    exampleHit: 'İsabet, sıra sende kaldı',
    exampleWin: 'Üç kare de vuruldu: gemi battı',
    'Choose an action.': 'Bir hamle seç.',
    'The game is over.': 'Oyun bitti.',
    'Your fleet is already ready.': 'Filon zaten hazır.',
    'Pick a ship.': 'Bir gemi seç.',
    'Lift that ship first.': 'Önce o gemiyi kaldır.',
    'That ship does not fit there.': 'O gemi oraya sığmıyor.',
    'Pick a ship to lift.': 'Kaldırmak için bir gemi seç.',
    'Pick a ship to rotate.': 'Döndürmek için bir gemi seç.',
    'The fleet could not be placed.': 'Filo yerleştirilemedi.',
    'Place every ship first.': 'Önce bütün gemileri yerleştir.',
    'Place your fleet first.': 'Önce filonu yerleştir.',
    'Pick a square.': 'Bir kare seç.',
    'Not your turn.': 'Sıra sende değil.',
    'You already fired there.': 'Oraya zaten ateş ettin.',
  },
  en: {
    you: 'You', yourTurn: 'Your turn', theirTurn: '{name} is playing', won: '{name} won!', youWon: 'You won! 🎉',
    watching: 'Watching', left: 'left', leave: 'Leave the table',
    how: 'How to play', close: 'Got it', help: 'How to play', next: 'Next', prev: 'Back',
    place: 'Drag a ship. Tap it to rotate', placing: 'Fleets are being placed', wait: 'The other fleet is being placed',
    fire: 'Pick a square in enemy waters', again: 'Hit! Fire once more',
    waters: 'Enemy waters', fleet: 'Your fleet', rotate: 'Rotate', random: 'Random', ready: 'Ready',
    miss: 'Miss', hit: 'Hit', sunk: 'Ship sunk',
    step1: 'Drag a ship onto the grid. Tap it to rotate.',
    step2: 'The battle starts when both fleets are ready. Enemy ships stay hidden.',
    step3: 'Take turns firing at a square. A miss ends your turn.',
    step4: 'A hit lets you fire again.',
    step5: 'A ship sinks when every square is hit. Sink the whole fleet to win.',
    examplePlace: 'Drop the ship, then tap to turn it',
    exampleHide: 'The other side sees empty water',
    exampleFire: 'That shot missed',
    exampleHit: 'A hit, and you shoot again',
    exampleWin: 'All three squares hit: the ship sinks',
    'Choose an action.': 'Choose an action.',
    'The game is over.': 'The game is over.',
    'Your fleet is already ready.': 'Your fleet is already ready.',
    'Pick a ship.': 'Pick a ship.',
    'Lift that ship first.': 'Lift that ship first.',
    'That ship does not fit there.': 'That ship does not fit there.',
    'Pick a ship to lift.': 'Pick a ship to lift.',
    'Pick a ship to rotate.': 'Pick a ship to rotate.',
    'The fleet could not be placed.': 'The fleet could not be placed.',
    'Place every ship first.': 'Place every ship first.',
    'Place your fleet first.': 'Place your fleet first.',
    'Pick a square.': 'Pick a square.',
    'Not your turn.': 'Not your turn.',
    'You already fired there.': 'You already fired there.',
  },
}

const kampuse = await connect<View>('amiral-batti')
const words: Record<string, string> = WORDS[kampuse.lang]
const say = (key: string, vars: Record<string, string> = {}) => (words[key] ?? key).replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? '')

const app = document.getElementById('app')!
app.innerHTML = `
  <div class="top"><button class="help" type="button" aria-label="${say('help')}">?</button></div>
  <div class="players"></div>
  <div class="status"></div>
  <div class="hint"></div>
  <div class="tray"></div>
  <div class="tools" hidden>
    <button class="rotate" type="button">${say('rotate')}</button>
    <button class="random" type="button">${say('random')}</button>
    <button class="ready" type="button">${say('ready')}</button>
  </div>
  <p class="caption waters" hidden>${say('waters')}</p>
  <div class="board enemy" hidden></div>
  <p class="caption fleet-label">${say('fleet')}</p>
  <div class="fleet-wrap"><div class="board own"></div></div>
  <div class="watch" hidden></div>
  ${kampuse.watching ? '' : `<button class="leave">${say('leave')}</button>`}
  <div class="sheet" hidden>
    <section class="panel" role="dialog" aria-modal="true" aria-labelledby="how-title">
      <h2 id="how-title">${say('how')}</h2>
      <div class="pager">
        <div class="track">
          <article class="slide"><p>${say('step1')}</p><div class="demo" data-demo="place"></div><small>${say('examplePlace')}</small></article>
          <article class="slide"><p>${say('step2')}</p><div class="demo" data-demo="hide"></div><small>${say('exampleHide')}</small></article>
          <article class="slide"><p>${say('step3')}</p><div class="demo" data-demo="miss"></div><small>${say('exampleFire')}</small></article>
          <article class="slide"><p>${say('step4')}</p><div class="demo" data-demo="hit"></div><small>${say('exampleHit')}</small></article>
          <article class="slide"><p>${say('step5')}</p><div class="demo" data-demo="win"></div><small>${say('exampleWin')}</small></article>
        </div>
      </div>
      <div class="dots" aria-hidden="true"></div>
      <div class="pager-nav">
        <button class="prev" type="button">${say('prev')}</button>
        <button class="go" type="button">${say('next')}</button>
      </div>
    </section>
  </div>`

const playersEl = app.querySelector<HTMLElement>('.players')!
const statusEl = app.querySelector<HTMLElement>('.status')!
const hintEl = app.querySelector<HTMLElement>('.hint')!
const trayEl = app.querySelector<HTMLElement>('.tray')!
const toolsEl = app.querySelector<HTMLElement>('.tools')!
const enemyEl = app.querySelector<HTMLElement>('.enemy')!
const ownEl = app.querySelector<HTMLElement>('.own')!
const fleetWrap = app.querySelector<HTMLElement>('.fleet-wrap')!
const watersEl = app.querySelector<HTMLElement>('.waters')!
const fleetLabel = app.querySelector<HTMLElement>('.fleet-label')!
const watchEl = app.querySelector<HTMLElement>('.watch')!
const sheetEl = app.querySelector<HTMLElement>('.sheet')!
const trackEl = app.querySelector<HTMLElement>('.track')!
const dotsEl = app.querySelector<HTMLElement>('.dots')!
const prevBtn = app.querySelector<HTMLButtonElement>('.prev')!
const goBtn = app.querySelector<HTMLButtonElement>('.go')!
const slides = app.querySelectorAll('.slide').length

let page = 0
let dragX = 0
let selected = 0
let dir: Dir = 'h'
let suppressTap = false
let drag: null | { ship: number; dir: Dir; grab: number; fromBoard: boolean; x: number; y: number; moved: boolean } = null

function send(move: Move) { kampuse.move(move) }

function showPage(next: number) {
  page = Math.max(0, Math.min(slides - 1, next))
  trackEl.style.transform = `translateX(-${page * 100}%)`
  dotsEl.replaceChildren(...Array.from({ length: slides }, (_, i) => {
    const dot = document.createElement('span')
    if (i === page) dot.className = 'on'
    return dot
  }))
  prevBtn.disabled = page === 0
  goBtn.textContent = page === slides - 1 ? say('close') : say('next')
}
function openHelp() { showPage(0); sheetEl.hidden = false }
function closeHelp() { sheetEl.hidden = true }

app.querySelector('.leave')?.addEventListener('click', () => kampuse.leave())
app.querySelector('.help')?.addEventListener('click', openHelp)
app.querySelector('.rotate')?.addEventListener('click', () => { dir = dir === 'h' ? 'v' : 'h'; draw(kampuse.last) })
app.querySelector('.random')?.addEventListener('click', () => send({ type: 'random' }))
app.querySelector('.ready')?.addEventListener('click', () => send({ type: 'ready' }))
prevBtn.addEventListener('click', () => showPage(page - 1))
goBtn.addEventListener('click', () => { if (page === slides - 1) closeHelp(); else showPage(page + 1) })
sheetEl.addEventListener('click', (event) => { if (event.target === sheetEl) closeHelp() })
trackEl.addEventListener('pointerdown', (event) => { dragX = event.clientX })
trackEl.addEventListener('pointerup', (event) => {
  const dx = event.clientX - dragX
  if (dx < -40) showPage(page + 1)
  if (dx > 40) showPage(page - 1)
})
showPage(0)

function paintDemo(host: HTMLElement, kind: string) {
  const size = 5
  host.replaceChildren()
  host.style.gridTemplateColumns = `repeat(${size}, 1fr)`
  for (let cell = 0; cell < size * size; cell++) {
    const square = document.createElement('span')
    square.className = 'demo-cell'
    const ship = kind !== 'hide' && kind !== 'miss' && (cell === 6 || cell === 7 || cell === 8)
    if (ship) {
      square.classList.add('ship')
      square.append(part(cell === 6 ? 'bow' : cell === 8 ? 'stern' : 'mid', 'h'))
    }
    if ((kind === 'miss' && cell === 2) || (kind === 'hit' && cell === 7) || (kind === 'win' && (cell === 6 || cell === 7 || cell === 8))) {
      square.classList.add(kind === 'miss' ? 'miss' : 'hit')
    }
    if (kind === 'win' && (cell === 6 || cell === 7 || cell === 8)) square.classList.add('sunk')
    host.append(square)
  }
}
app.querySelectorAll<HTMLElement>('.demo').forEach((demo) => paintDemo(demo, demo.dataset.demo ?? ''))

function paintBoard(host: HTMLElement, size: number, paint: (cell: number, button: HTMLButtonElement) => void, tap?: (cell: number) => void) {
  if (host.childElementCount !== size * size) {
    host.replaceChildren()
    host.style.gridTemplateColumns = `repeat(${size}, 1fr)`
    for (let cell = 0; cell < size * size; cell++) {
      const button = document.createElement('button')
      button.className = 'cell'
      button.type = 'button'
      const at = cell
      button.addEventListener('click', () => tap?.(at))
      host.append(button)
    }
  }
  Array.from(host.children).forEach((node, cell) => paint(cell, node as HTMLButtonElement))
}

function shipAt(view: View, cell: number) {
  return view.mine.find((ship) => ship.cells.includes(cell))
}

function draw(turn: Turn<View> | null) {
  playersEl.innerHTML = kampuse.players.map((p) => `
    <div class="player${turn?.turn.includes(p.side) ? ' now' : ''}${p.in ? '' : ' gone'}">
      <img src="${escape(p.avatar)}" alt="">
      <div><b>${escape(p.name)}</b><small>${p.side === kampuse.me.side ? say('you') : p.in ? '' : say('left')}</small></div>
    </div>`).join('')
  if (!turn) return
  const view = turn.view
  const mine = !kampuse.watching && turn.turn.includes(kampuse.me.side)
  const placing = view.phase === 'place' && !kampuse.watching && !view.ready[kampuse.me.side]
  statusEl.innerHTML = statusText(turn, mine, view)
  hintEl.textContent = hintText(turn, mine, view)

  trayEl.hidden = !placing
  toolsEl.hidden = !placing
  if (placing) {
    if (!view.mine.length) selected = 0
    else if (shipPlaced(view, selected)) selected = nextOpen(view)
    trayEl.replaceChildren(...view.fleet.map((length, ship) => {
      const button = document.createElement('button')
      button.type = 'button'
      button.className = `chip${selected === ship ? ' on' : ''}${shipPlaced(view, ship) ? ' set' : ''}`
      button.replaceChildren(piece(length, dir))
      button.addEventListener('pointerdown', (event) => startDrag(event, ship, false, 0))
      button.addEventListener('click', () => {
        if (suppressTap) return
        if (shipPlaced(view, ship)) send({ type: 'lift', ship })
        else { selected = ship; draw(kampuse.last) }
      })
      return button
    }))
  }

  const showEnemy = !kampuse.watching && view.phase === 'battle'
  enemyEl.hidden = !showEnemy
  watersEl.hidden = !showEnemy
  fleetWrap.hidden = kampuse.watching
  fleetLabel.hidden = kampuse.watching
  watchEl.hidden = !kampuse.watching
  ownEl.classList.toggle('mini', showEnemy)

  if (kampuse.watching && view.watch) {
    watchEl.replaceChildren(...view.watch.map((board, side) => {
      const wrap = document.createElement('div')
      wrap.innerHTML = `<p class="caption">${escape(kampuse.players[side]?.name ?? '')}</p>`
      const grid = document.createElement('div')
      grid.className = 'board mini'
      paintBoard(grid, view.size, (cell, button) => {
        const shot = board.shots[cell]
        button.className = `cell${shot ? ` ${shot}` : ''}`
        button.disabled = true
      })
      wrap.append(grid)
      return wrap
    }))
  }

  if (showEnemy) {
    paintBoard(enemyEl, view.size, (cell, button) => {
      const shot = view.shots[cell]
      const last = view.last?.side === kampuse.me.side && view.last.cell === cell
      button.className = `cell${shot ? ` ${shot}` : ''}${last ? ' last' : ''}${mine && !shot && !turn.over ? ' open' : ''}`
      button.disabled = !(mine && !shot && !turn.over)
    }, fireAt)
  }

  if (!kampuse.watching) {
    paintBoard(ownEl, view.size, (cell, button) => {
      const ship = shipAt(view, cell)
      const shot = view.incoming[cell]
      button.className = `cell${ship ? ' ship' : ''}${ship?.sunk ? ' sunk' : ''}${shot ? ` ${shot}` : ''}`
      button.querySelector('.part')?.remove()
      if (ship) {
        const at = ship.cells.indexOf(cell)
        const facing: Dir = ship.cells.length > 1 && ship.cells[1] === ship.cells[0] + view.size ? 'v' : 'h'
        button.append(part(at === 0 ? 'bow' : at === ship.cells.length - 1 ? 'stern' : 'mid', facing))
      }
      button.disabled = !placing
      button.onpointerdown = placing && ship ? (event) => {
        const grab = Math.max(0, ship.cells.indexOf(cell))
        startDrag(event, ship.ship, true, grab)
      } : null
    }, placeAt)
  }
}

function current(): { turn: Turn<View>; view: View; mine: boolean; placing: boolean } | null {
  const turn = kampuse.last
  if (!turn) return null
  const view = turn.view
  const mine = !kampuse.watching && turn.turn.includes(kampuse.me.side)
  const placing = view.phase === 'place' && !kampuse.watching && !view.ready[kampuse.me.side] && !turn.over
  return { turn, view, mine, placing }
}

function fireAt(cell: number) {
  const now = current()
  if (now?.mine && now.view.phase === 'battle' && !now.view.shots[cell]) send({ type: 'fire', cell })
}

function placeAt(cell: number) {
  if (suppressTap) return
  const now = current()
  if (!now?.placing) return
  const { view } = now
  const ship = shipAt(view, cell)
  if (ship) {
    send({ type: 'rotate', ship: ship.ship })
    return
  }
  if (shipPlaced(view, selected)) selected = nextOpen(view)
  if (selected < 0) return
  send({ type: 'place', ship: selected, row: Math.floor(cell / view.size), col: cell % view.size, dir })
}

function piece(length: number, facing: Dir): HTMLElement {
  const node = document.createElement('span')
  node.className = `piece ${facing}`
  for (let i = 0; i < length; i++) {
    const seg = document.createElement('span')
    seg.className = `seg${i === 0 ? ' bow' : ''}${i === length - 1 ? ' stern' : ''}`
    node.append(seg)
  }
  return node
}

function part(kind: 'bow' | 'mid' | 'stern', facing: Dir): HTMLElement {
  const node = document.createElement('span')
  node.className = `part ${facing} ${kind}`
  return node
}

function startDrag(event: PointerEvent, ship: number, fromBoard: boolean, grab: number) {
  const now = current()
  if (!now?.placing) return
  if (!fromBoard && shipPlaced(now.view, ship)) return
  event.preventDefault()
  const target = event.currentTarget
  if (target instanceof HTMLElement) {
    try { target.setPointerCapture(event.pointerId) } catch { /* capture is optional */ }
  }
  drag = { ship, dir: fromBoard ? shipDir(now.view, ship) : dir, grab, fromBoard, x: event.clientX, y: event.clientY, moved: false }
  selected = ship
}

function shipDir(view: View, ship: number): Dir {
  const cells = view.mine.find((item) => item.ship === ship)?.cells ?? []
  return cells.length > 1 && cells[1] === cells[0] + view.size ? 'v' : 'h'
}

function dropAt(x: number, y: number) {
  const now = current()
  if (!drag || !now) return
  const cell = cellAt(x, y)
  const currentDrag = drag
  drag = null
  clearPreview()
  document.querySelector('.ghost')?.remove()
  if (cell === null) {
    if (currentDrag.fromBoard && currentDrag.moved) send({ type: 'lift', ship: currentDrag.ship })
    return
  }
  let row = Math.floor(cell / now.view.size)
  let col = cell % now.view.size
  if (currentDrag.dir === 'h') col -= currentDrag.grab
  else row -= currentDrag.grab
  if (currentDrag.fromBoard) send({ type: 'shift', ship: currentDrag.ship, row, col, dir: currentDrag.dir })
  else send({ type: 'place', ship: currentDrag.ship, row, col, dir: currentDrag.dir })
}

function cellAt(x: number, y: number): number | null {
  const node = document.elementFromPoint(x, y)
  const cell = node instanceof Element ? node.closest('.own .cell') : null
  if (!cell || !ownEl.contains(cell)) return null
  const index = Array.from(ownEl.children).indexOf(cell)
  return index >= 0 ? index : null
}

function clearPreview() {
  ownEl.querySelectorAll('.preview, .bad').forEach((node) => node.classList.remove('preview', 'bad'))
}

function showPreview(x: number, y: number) {
  const now = current()
  if (!drag || !now) return
  clearPreview()
  const cell = cellAt(x, y)
  if (cell === null) return
  let row = Math.floor(cell / now.view.size)
  let col = cell % now.view.size
  if (drag.dir === 'h') col -= drag.grab
  else row -= drag.grab
  const length = now.view.fleet[drag.ship]
  const spots: number[] = []
  let ok = true
  for (let i = 0; i < length; i++) {
    const r = drag.dir === 'v' ? row + i : row
    const c = drag.dir === 'h' ? col + i : col
    if (r < 0 || c < 0 || r >= now.view.size || c >= now.view.size) ok = false
    else spots.push(r * now.view.size + c)
  }
  const taken = new Set(now.view.mine.filter((ship) => ship.ship !== drag!.ship).flatMap((ship) => ship.cells))
  if (spots.some((spot) => taken.has(spot))) ok = false
  for (const spot of spots) ownEl.children[spot]?.classList.add(ok ? 'preview' : 'bad')
}

function moveGhost(x: number, y: number) {
  if (!drag) return
  let ghost = document.querySelector<HTMLElement>('.ghost')
  if (!ghost) {
    ghost = piece(kampuse.last?.view.fleet[drag.ship] ?? 2, drag.dir)
    ghost.classList.add('ghost')
    document.body.append(ghost)
  }
  ghost.style.left = `${x}px`
  ghost.style.top = `${y}px`
}

app.addEventListener('pointermove', (event) => {
  if (!drag) return
  if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 8) drag.moved = true
  if (!drag.moved) return
  moveGhost(event.clientX, event.clientY)
  showPreview(event.clientX, event.clientY)
})
function endDrag(event: PointerEvent) {
  if (!drag) return
  const tapped = drag
  if (tapped.moved) {
    suppressTap = true
    dropAt(event.clientX, event.clientY)
    window.setTimeout(() => { suppressTap = false }, 0)
    return
  }
  drag = null
  if (tapped.fromBoard) {
    suppressTap = true
    send({ type: 'rotate', ship: tapped.ship })
    window.setTimeout(() => { suppressTap = false }, 0)
    return
  }
  if (selected === tapped.ship) dir = dir === 'h' ? 'v' : 'h'
  selected = tapped.ship
  suppressTap = true
  draw(kampuse.last)
  window.setTimeout(() => { suppressTap = false }, 0)
}
app.addEventListener('pointerup', endDrag)
window.addEventListener('pointerup', endDrag)
window.addEventListener('pointermove', (event) => {
  if (!drag) return
  if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 8) drag.moved = true
  if (!drag.moved) return
  moveGhost(event.clientX, event.clientY)
  showPreview(event.clientX, event.clientY)
})
app.addEventListener('pointercancel', () => {
  drag = null
  clearPreview()
  document.querySelector('.ghost')?.remove()
})

function shipPlaced(view: View, ship: number): boolean {
  return view.mine.some((item) => item.ship === ship)
}

function nextOpen(view: View): number {
  return view.fleet.findIndex((_, ship) => !shipPlaced(view, ship))
}

function hintText(turn: Turn<View>, mine: boolean, view: View): string {
  if (turn.over) return ''
  if (kampuse.watching) return ''
  if (view.phase === 'place') return view.ready[kampuse.me.side] ? say('wait') : say('place')
  if (!mine) return ''
  return view.last?.side === kampuse.me.side && view.last.result !== 'miss' ? say('again') : say('fire')
}

function statusText(turn: Turn<View>, mine: boolean, view: View): string {
  if (turn.over) {
    const [winner] = turn.over.winners
    if (winner === undefined) return ''
    return winner === kampuse.me.side ? say('youWon') : say('won', { name: escape(kampuse.players[winner].name) })
  }
  const clock = turn.ends === null ? '' : ` <span class="clock">${Math.max(0, Math.ceil((turn.ends - Date.now()) / 1000))}</span>`
  if (view.last?.side === kampuse.me.side && view.phase === 'battle' && mine) {
    return `${say(view.last.result)} · ${say('yourTurn')}${clock}`
  }
  if (mine) return say('yourTurn') + clock
  const side = turn.turn[0]
  const name = kampuse.players[side]?.name ?? ''
  return (kampuse.watching ? `${say('watching')} · ` : '') + (turn.turn.length > 1 ? say(kampuse.watching ? 'placing' : 'place') : say('theirTurn', { name: escape(name) })) + clock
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
kampuse.on('view', (turn) => { if (!drag?.moved) draw(turn) })
kampuse.on('players', () => { if (!drag?.moved) draw(kampuse.last) })
setInterval(() => kampuse.last && !kampuse.last.over && !drag?.moved && draw(kampuse.last), 500)
draw(kampuse.last)
