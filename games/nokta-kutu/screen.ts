// A sheet with dots on it. Every gap between two dots is a button in the shape of a diamond, so the whole sheet can be tapped.
import { connect } from '@kampuse/games-kit'
import { LINES, SIZE, type View } from './rules'

const kampuse = await connect<View>()

const make = <K extends 'div' | 'button'>(kind: K, name: string) => {
  const el = document.createElement(kind)
  el.className = name
  return el
}
const sheet = make('div', 'sheet')
sheet.dataset.side = String(kampuse.me.side)
const field = make('div', 'field')
sheet.append(field)
document.getElementById('app')!.append(sheet)

const put = (el: HTMLElement, x: number, y: number) => {
  el.style.setProperty('--x', String(x))
  el.style.setProperty('--y', String(y))
  field.append(el)
}
const boxes = Array.from({ length: SIZE * SIZE }, (_, i) => {
  const box = make('div', 'box')
  put(box, i % SIZE, Math.floor(i / SIZE))
  return box
})
const lines = Array.from({ length: LINES }, (_, i) => {
  const flat = i < LINES / 2
  const n = flat ? i : i - LINES / 2
  const wide = flat ? SIZE : SIZE + 1
  const gap = make('button', `gap ${flat ? 'flat' : 'tall'}`)
  gap.dataset.line = String(i)
  gap.setAttribute('aria-label', kampuse.t('Line {n}', { n: i + 1 }))
  gap.onclick = () => {
    if (kampuse.myTurn) kampuse.move({ line: i })
  }
  const line = make('div', `line ${flat ? 'flat' : 'tall'}`)
  put(gap, n % wide, Math.floor(n / wide))
  put(line, n % wide, Math.floor(n / wide))
  return { gap, line }
})
for (let i = 0; i < (SIZE + 1) ** 2; i++) put(make('div', 'dot'), i % (SIZE + 1), Math.floor(i / (SIZE + 1)))

let drawn: View | null = null
kampuse.on('view', ({ view, over }) => {
  sheet.classList.toggle('mine', kampuse.myTurn && !over)
  let closed = false
  lines.forEach(({ gap, line }, i) => {
    const owner = view.lines[i]
    gap.hidden = owner !== null
    line.classList.toggle('drawn', owner !== null)
    line.classList.toggle('last', view.last === i)
    line.classList.toggle('new', !!drawn && owner !== null && drawn.lines[i] === null)
    if (owner === null) delete line.dataset.side
    else line.dataset.side = String(owner)
  })
  boxes.forEach((box, i) => {
    const owner = view.boxes[i]
    if (owner === null) {
      box.replaceChildren()
      delete box.dataset.side
    } else if (box.dataset.side !== String(owner)) {
      const mark = make('div', 'k-mark')
      mark.dataset.side = String(owner)
      box.dataset.side = String(owner)
      box.replaceChildren(mark)
      box.classList.toggle('k-pop', !!drawn)
      closed ||= !!drawn
    }
  })
  if (drawn && view.last !== drawn.last) kampuse.sound(closed ? 'good' : 'place')
  drawn = view
})
