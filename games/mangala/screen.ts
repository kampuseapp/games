// The board as whoever looks at it sits: their pits in front, their treasury on the right. Stones are sown one by one.
import { connect } from '@kampuse/games-kit'
import { sow, treasury, type View } from './rules'

const kampuse = await connect<View>()
const me = kampuse.watching ? 0 : kampuse.me.side

const div = (name: string, ...kids: Node[]) => {
  const el = document.createElement('div')
  el.className = name
  el.append(...kids)
  return el
}
const board = div('mangala')
document.getElementById('app')!.append(board)

type Pit = { el: HTMLElement; stones: HTMLElement; count: HTMLElement }
const pits = new Map<number, Pit>()
function pit(i: number, name: string, column: number) {
  const own = name === 'mine'
  const el = document.createElement(own ? 'button' : 'div')
  el.className = `pit ${name}`
  el.dataset.pit = String(i)
  el.style.setProperty('--at', String(column))
  const stones = div('stones')
  const count = div('count k-num')
  el.append(stones, count)
  if (own) {
    el.setAttribute('aria-label', kampuse.t('Pit {n}', { n: column - 1 }))
    el.onclick = () => {
      if (kampuse.myTurn && !busy) kampuse.move({ pit: i })
    }
  }
  board.append(el)
  pits.set(i, { el, stones, count })
}
const start = me === 0 ? 0 : 7
for (let k = 0; k < 6; k++) {
  pit((start + 12 - k) % 14, 'theirs', k + 2)
  pit(start + k, 'mine', k + 2)
}
pit(treasury(1 - me), 'store left', 1)
pit(treasury(me), 'store right', 8)

let shown: number[] | null = null
let busy = false
let timer = 0

/** Shows the board so; `lit`: with the pits that got a stone lit, and the stones popping in. */
function draw(now: number[], lit: boolean) {
  for (const [i, { stones, count, el }] of pits) {
    const n = now[i]
    while (stones.childElementCount > n) stones.lastElementChild!.remove()
    while (stones.childElementCount < n) stones.append(div(`stone${lit ? ' k-pop' : ''}`))
    count.textContent = String(n)
    el.classList.toggle('grew', lit && n > shown![i])
    el.classList.toggle('many', n > (el.classList.contains('store') ? 32 : 12))
  }
  shown = [...now]
}
function light() {
  const mine = kampuse.myTurn && !busy
  for (const [, { el, stones }] of pits) el.classList.toggle('can', mine && el.classList.contains('mine') && stones.childElementCount > 0)
}

/** Moves wait their turn: a robot may answer while the stones are still falling. */
const waiting: View[] = []
kampuse.on('view', ({ view }) => {
  waiting.push(view)
  if (!busy) play()
})

function play() {
  // Far behind (the phone was away): straight to how it stands.
  if (waiting.length > 3) {
    draw(waiting.pop()!.pits, false)
    waiting.length = 0
  }
  const view = waiting.shift()
  if (!view) return light()
  const { last } = view
  const steps = shown && last ? sow(shown, last.side, last.pit).steps : []
  // Only the move that leads here is played out; anything else (a page opened again) is shown as it is.
  if (!steps.length || String(steps[steps.length - 1]) !== String(view.pits)) {
    draw(view.pits, false)
    return play()
  }
  busy = true
  light()
  const next = () => {
    const step = steps.shift()
    if (!step) {
      busy = false
      return play()
    }
    draw(step, true)
    kampuse.sound(!steps.length && last!.took ? 'take' : 'tap')
    timer = window.setTimeout(next, steps.length ? 170 : 420)
  }
  next()
}

// Put away: what was falling has fallen.
kampuse.on('pause', () => {
  clearTimeout(timer)
  busy = false
  if (kampuse.last) draw(kampuse.last.view.pits, false)
  waiting.length = 0
  light()
})
