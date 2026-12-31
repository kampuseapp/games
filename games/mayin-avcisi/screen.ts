// The field, and over it how many mines each of the two has stepped on.
import { connect } from '@kampuse/games-kit'
import { LIVES, SIZE, type View } from './rules'

const kampuse = await connect<View>()

const div = (name: string, ...kids: Node[]) => {
  const el = document.createElement('div')
  el.className = name
  el.append(...kids)
  return el
}
const app = document.getElementById('app')!
const mine = kampuse.watching ? 0 : kampuse.me.side
const tally = [mine, 1 - mine].map((side) => {
  const mark = div('k-mark')
  mark.dataset.side = String(side)
  const badge = div('badge', mark)
  badge.dataset.side = String(side)
  const slots = Array.from({ length: LIVES }, () => div('slot'))
  return { side, slots, el: div('tally', badge, ...slots) }
})
const board = div('k-board field')
app.append(div('tallies', ...tally.map((t) => t.el)), board)

const squares = Array.from({ length: SIZE * SIZE }, (_, i) => {
  const square = document.createElement('button')
  square.dataset.square = String(i)
  square.setAttribute('aria-label', kampuse.t('Square {n}', { n: i + 1 }))
  square.onclick = () => {
    if (kampuse.myTurn) kampuse.move({ square: i })
  }
  board.append(square)
  return square
})

let seen: View | null = null
kampuse.on('view', ({ view, over }) => {
  board.classList.toggle('mine', kampuse.myTurn && !over)
  squares.forEach((square, i) => {
    const what = view.squares[i]
    const by = view.by[i]
    const fresh = !!seen && what !== null && seen.squares[i] === null
    square.className = `square${what === null ? ' closed' : ''}${what === 'mine' ? ' hit' : ''}${view.last === i ? ' last' : ''}${fresh ? ' opens' : ''}`
    square.textContent = what === 'mine' ? '💥' : view.rest.includes(i) ? '💣' : what ? String(what) : ''
    // A patch opens outwards from where it was tapped.
    const from = view.last ?? 0
    square.style.setProperty('--far', String(Math.max(Math.abs(Math.floor(i / SIZE) - Math.floor(from / SIZE)), Math.abs((i % SIZE) - (from % SIZE)))))
    square.dataset.n = String(what ?? '')
    if (by === null || by < 0) delete square.dataset.side
    else square.dataset.side = String(by)
  })
  for (const { side, slots } of tally) slots.forEach((slot, i) => (slot.textContent = i < view.hits[side as 0 | 1] ? '💥' : ''))
  if (seen && view.last !== seen.last) {
    const hit = view.last !== null && view.squares[view.last] === 'mine'
    kampuse.sound(hit ? 'bad' : 'pop')
    if (hit) {
      board.classList.remove('k-shake')
      void board.offsetWidth
      board.classList.add('k-shake')
      if (view.by[view.last!] === kampuse.me.side) kampuse.buzz()
    }
  }
  seen = view
})
