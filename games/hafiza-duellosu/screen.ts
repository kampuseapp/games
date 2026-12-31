// Twenty cards. Two that do not match stay up for a moment on this phone, however quickly the next player turns one, and then turn back.
import { connect } from '@kampuse/games-kit'
import { CARDS, PICTURES, type View } from './rules'

/** How long a pair that does not match is there to be remembered (ms). */
const LOOK = 1_600

const kampuse = await connect<View>()

const div = (name: string, ...kids: Node[]) => {
  const el = document.createElement('div')
  el.className = name
  el.append(...kids)
  return el
}
const board = div('k-board cards')
board.dataset.side = String(kampuse.me.side)
document.getElementById('app')!.append(board)

const cards = Array.from({ length: CARDS }, (_, i) => {
  const face = div('face')
  const card = document.createElement('button')
  card.className = 'card'
  card.dataset.card = String(i)
  card.setAttribute('aria-label', kampuse.t('Card {n}', { n: i + 1 }))
  card.append(div('turning', div('back', div('comb')), face))
  card.onclick = () => {
    if (kampuse.myTurn) kampuse.move({ card: i })
  }
  board.append(card)
  return { card, face, until: 0 }
})

let seen: View | null = null
let timer = 0

function draw() {
  const { view, over } = kampuse.last!
  const now = performance.now()
  board.classList.toggle('mine', kampuse.myTurn && !over)
  let soonest = Infinity
  cards.forEach(({ card, face, until }, i) => {
    const owner = view.owner[i]
    const picture = view.cards[i]
    const missed = !!view.missed?.includes(i)
    if (picture !== null) face.textContent = PICTURES[picture]
    const up = owner !== null || i === view.first || now < until || (!!over && missed)
    if (now < until) soonest = Math.min(soonest, until - now)
    card.classList.toggle('up', up)
    card.classList.toggle('taken', owner !== null)
    if (owner !== null) face.dataset.side = String(owner)
    else delete face.dataset.side
  })
  clearTimeout(timer)
  if (soonest < Infinity) timer = window.setTimeout(draw, soonest + 20)
}

kampuse.on('view', ({ view }) => {
  if (view.missed && String(view.missed) !== String(seen?.missed)) for (const i of view.missed) cards[i].until = performance.now() + LOOK
  if (seen) {
    const found = view.owner.some((o, i) => o !== null && seen!.owner[i] === null)
    kampuse.sound(found ? 'good' : 'flip')
  }
  seen = view
  draw()
})
