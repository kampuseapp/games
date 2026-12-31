// The sea to fire at, large; under it one's own, small, and the ships still to find.
import { connect } from '@kampuse/games-kit'
import { SIZE, type Sea, type View } from './rules'

const kampuse = await connect<View>()
const { t } = kampuse
const me = kampuse.watching ? 0 : kampuse.me.side
const them = 1 - me

const div = (name: string, ...kids: (Node | string)[]) => {
  const el = document.createElement('div')
  el.className = name
  el.append(...kids)
  return el
}

/** A sea of squares, with the ships that can be seen under what was fired at them. */
function sea(name: string, tap?: (at: number) => void) {
  const el = div(`sea ${name}`)
  const squares = Array.from({ length: SIZE * SIZE }, (_, i) => {
    const square = tap ? document.createElement('button') : document.createElement('div')
    square.className = 'square'
    square.style.gridArea = `${Math.floor(i / SIZE) + 1} / ${(i % SIZE) + 1}`
    if (tap) {
      square.dataset.at = String(i)
      square.setAttribute('aria-label', t('Square {n}', { n: i + 1 }))
      square.onclick = () => tap(i)
    }
    el.append(square)
    return square
  })
  const hulls = new Map<string, HTMLElement>()
  const draw = (now: Sea, last: number | null, live: boolean) => {
    const here = new Set(now.ships.map((s) => s.squares.join()))
    for (const [key, hull] of hulls)
      if (!here.has(key)) {
        hull.remove()
        hulls.delete(key)
      }
    for (const { squares: at, sunk } of now.ships) {
      let hull = hulls.get(at.join())
      if (!hull) {
        const lies = at[1] - at[0] === 1
        const [row, col] = [Math.floor(at[0] / SIZE) + 1, (at[0] % SIZE) + 1]
        hull = div(`hull${live ? ' k-pop' : ''}`)
        hull.style.gridArea = `${row} / ${col} / ${row + (lies ? 1 : at.length)} / ${col + (lies ? at.length : 1)}`
        hulls.set(at.join(), hull)
        el.append(hull)
      }
      hull.classList.toggle('sunk', sunk)
    }
    now.marks.forEach((mark, i) => {
      const square = squares[i]
      if (live && i === last && square.dataset.mark !== mark) {
        square.classList.remove('splash')
        void square.offsetWidth
        square.classList.add('splash')
      }
      square.dataset.mark = mark ?? ''
      square.classList.toggle('last', i === last)
    })
  }
  return { el, draw }
}

const target = sea('theirs', (at) => {
  if (kampuse.myTurn) kampuse.move({ at })
})
const home = sea('home')
const afloat = div('afloat')
const title = kampuse.watching ? t("{name}'s sea", { name: kampuse.players[me].name }) : t('Your sea')
document.getElementById('app')!.append(
  div('page', target.el, div('under', div('part', div('k-chip', title), home.el), div('part rest', div('k-chip', t('Still to sink')), afloat))),
)

let seen: View | null = null
kampuse.on('view', ({ view, over }) => {
  const { last } = view
  const live = !!seen && String(seen.last?.at) + seen.last?.side !== String(last?.at) + last?.side
  target.el.classList.toggle('mine', kampuse.myTurn && !over)
  target.draw(view.seas[them], last?.side === me ? last.at : null, live)
  home.draw(view.seas[me], last?.side === them ? last.at : null, live)
  afloat.replaceChildren(...view.seas[them].afloat.map((size) => div('ship', ...Array.from({ length: size }, () => div('deck')))))
  if (live && last) {
    kampuse.sound(last.what === 'sunk' ? 'take' : last.what === 'hit' ? 'dice' : 'tap')
    if (last.side === them && last.what !== 'miss') {
      kampuse.buzz()
      home.el.classList.remove('k-shake')
      void home.el.offsetWidth
      home.el.classList.add('k-shake')
    }
  }
  seen = view
})
