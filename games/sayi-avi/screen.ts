// Two notepads: on the left the number you hunt with your guesses at it, on the right your own with theirs. Under them, the keys.
import { connect } from '@kampuse/games-kit'
import type { Guess, View } from './rules'

const kampuse = await connect<View>()
const { t } = kampuse
const me = kampuse.watching ? 0 : kampuse.me.side

const div = (name: string, ...kids: (Node | string)[]) => {
  const el = document.createElement('div')
  el.className = name
  el.append(...kids)
  return el
}
const button = (name: string, label: string, press: () => void) => {
  const el = document.createElement('button')
  el.className = name
  el.textContent = label
  el.onclick = press
  return el
}

/** One side's notepad: what they guess at, and how near they came. */
function pad(hunter: number) {
  const target = 1 - hunter
  const mine = kampuse.me.side
  const title = mine < 0 ? t("{name}'s number", { name: kampuse.players[target].name }) : t(target === mine ? 'Your number' : 'Their number')
  const secret = div('secret')
  const list = div('list')
  return { hunter, target, secret, list, el: div(`k-card pad${hunter === me ? ' hunt' : ''}`, div('pad-title', title), secret, list) }
}
const pads = [pad(me), pad(1 - me)]
const app = document.getElementById('app')!
const page = div('page', div('pads', ...pads.map((p) => p.el)))
app.append(page)

let entry = ''
const slots = Array.from({ length: 4 }, () => div('k-tile slot'))
const keys = Array.from({ length: 10 }, (_, i) => {
  const digit = String((i + 1) % 10)
  const key = button('key', digit, () => press(digit))
  key.dataset.key = digit
  return key
})
const erase = button('k-btn erase', '⌫', () => write(entry.slice(0, -1)))
erase.setAttribute('aria-label', t('Delete'))
const go = button('k-btn k-btn-honey go', t('Guess'), () => {
  if (kampuse.myTurn) kampuse.move({ digits: entry })
})
if (!kampuse.watching) page.append(div('entry', div('slots', ...slots), erase, go), div('keys', ...keys))

/** A digit goes in once: pressed again, it comes out. */
function press(digit: string) {
  if (entry.includes(digit)) write(entry.replace(digit, ''))
  else if (entry.length < 4) write(entry + digit)
  kampuse.sound('tap')
}
function write(next: string) {
  entry = next
  slots.forEach((slot, i) => {
    slot.textContent = entry[i] ?? ''
    slot.classList.toggle('full', !!entry[i])
    slot.classList.toggle('now', i === entry.length)
  })
  for (const key of keys) key.classList.toggle('used', entry.includes(key.dataset.key!))
  go.classList.toggle('ready', entry.length === 4 && kampuse.myTurn)
}

function row({ digits, right, near }: Guess) {
  const hint = div('hint')
  if (right) hint.append(div('right', `+${right}`))
  if (near) hint.append(div('near', `−${near}`))
  if (!right && !near) hint.append(div('none', '0'))
  return div(`row${right === 4 ? ' found' : ''}`, div('digits k-num', digits), hint)
}

let seen = false
kampuse.on('view', ({ view, over }) => {
  page.classList.toggle('over', !!over)
  for (const { hunter, target, secret, list } of pads) {
    const digits = view.secrets[target]
    secret.replaceChildren(...[0, 1, 2, 3].map((i) => div(`k-tile${digits ? '' : ' back'}`, digits?.[i] ?? '?')))
    const guesses = view.guesses[hunter]
    // Read again from the start, or one more at the end.
    if (guesses.length < list.childElementCount) list.replaceChildren()
    for (const g of guesses.slice(list.childElementCount)) {
      const el = row(g)
      if (seen) {
        el.classList.add('k-pop')
        kampuse.sound(g.right === 4 ? 'good' : 'place')
        if (hunter === kampuse.me.side && g.digits === entry) entry = ''
      }
      list.append(el)
    }
    list.scrollTop = list.scrollHeight
  }
  seen = true
  write(entry)
})
write('')
