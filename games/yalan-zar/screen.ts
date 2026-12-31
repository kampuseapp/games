// The table: the others' dice under their hands, the bid in the middle, one's own dice, and what to say. When a bid is called, everybody's
// dice are shown for a while before the next round.
import { connect } from '@kampuse/games-kit'
import { higher, type Shown, type View } from './rules'

/** How long the dice lie open after a call, for whoever does not tap on (ms). */
const LOOK = 6_500

const kampuse = await connect<View>()
const { t } = kampuse
const me = kampuse.me.side

const div = (name: string, ...kids: (Node | string)[]) => {
  const el = document.createElement('div')
  el.className = name
  el.append(...kids)
  return el
}
const button = (name: string, label: Node | string, press: () => void) => {
  const el = document.createElement('button')
  el.className = name
  el.append(label)
  el.onclick = press
  return el
}
/** A die: its pips, a hexagon for the wild one, or its back. */
const die = (face: number | null, name = '') => {
  const el = div(`die ${face === null ? 'back' : `f${face}`} ${name}`)
  if (face !== null) for (let i = 0; i < (face === 1 ? 1 : face); i++) el.append(div('pip'))
  return el
}
const nameOf = (side: number) => (side === me ? t('You') : kampuse.players[side].name)

const others = div('others')
const middle = div('middle')
const mine = div('hand')
const own = div('own', div('k-chip', t('Your dice')), mine)

/** The call that is being looked at now. */
let open: Shown | null = null

// What to say: how many, of which number.
let count = 1
let face = 2
const many = div('many k-num')
const faces = [2, 3, 4, 5, 6].map((f) => {
  const el = button('face', die(f), () => set(count, f))
  el.dataset.face = String(f)
  el.setAttribute('aria-label', t('Number {n}', { n: f }))
  return el
})
const less = button('k-btn step less', '−', () => set(count - 1, face))
less.setAttribute('aria-label', t('Fewer'))
const more = button('k-btn step more', '+', () => set(count + 1, face))
more.setAttribute('aria-label', t('More'))
const say = button('k-btn k-btn-honey say', '', () => {
  if (kampuse.myTurn) kampuse.move({ count, face })
})
const liar = button('k-btn liar', t('Liar!'), () => {
  if (kampuse.myTurn) kampuse.move({ liar: true })
})
const talk = div('talk', div('pick', less, many, more, div('faces', ...faces)), div('acts', liar, say))
const page = div('page', others, middle)
if (!kampuse.watching) page.append(own, talk)
document.getElementById('app')!.append(page)

function set(n: number, f: number) {
  const view = kampuse.last?.view
  const total = view ? view.counts.reduce((a, b) => a + b, 0) : 1
  count = Math.min(Math.max(1, n), total)
  face = f
  many.textContent = String(count)
  for (const el of faces) el.classList.toggle('on', el.dataset.face === String(face))
  say.classList.toggle('ready', kampuse.myTurn && !open && !!view && higher(view.bid, count, face))
}

/** The least that beats the bid on the table: where the keys start. */
function least({ bid, mine: dice }: View) {
  if (!bid) {
    // The number one has most of.
    const best = [6, 5, 4, 3, 2].reduce((a, b) => (dice.filter((d) => d === b).length > dice.filter((d) => d === a).length ? b : a))
    return set(1, best)
  }
  if (bid.face < 6) set(bid.count, bid.face + 1)
  else set(bid.count + 1, 2)
}

let timer = 0
/** The last call that was looked at. */
let looked = 0
let round = 0
let bidSeen = ''

function close() {
  clearTimeout(timer)
  open = null
  if (kampuse.last) draw(kampuse.last.view, !!kampuse.last.over)
}

function draw(view: View, over: boolean) {
  page.classList.toggle('open', !!open)
  const dice = (side: number) => {
    if (open) return open.dice[side].map((d) => die(d, d === open!.bid.face || d === 1 ? 'counts' : 'not'))
    return Array.from({ length: view.counts[side] }, () => die(null))
  }
  others.replaceChildren(
    ...kampuse.players.map((_, i) => (Math.max(0, me) + i) % kampuse.players.length).filter((side) => side !== me).map((side) => {
      const el = div(`other${view.counts[side] || open?.dice[side].length ? '' : ' out'}`, div('k-chip', nameOf(side)), div('hand small', ...dice(side)))
      el.classList.toggle('turn', !open && !over && !!kampuse.last?.turn.includes(side))
      return el
    }),
  )
  if (open) {
    const { bid, total, loser } = open
    const isTrue = total >= bid.count
    const lost =
      loser === me
        ? t(isTrue ? 'The bid was true. You lose a die.' : 'The bid was a bluff. You lose a die.')
        : t(isTrue ? 'The bid was true. {name} loses a die.' : 'The bid was a bluff. {name} loses a die.', { name: nameOf(loser) })
    middle.className = 'middle k-pop'
    middle.replaceChildren(
      div('line', bidOf(bid.count, bid.face)),
      div('found', t('There are {n} on the table', { n: total })),
      div('lost', lost),
      ...(over ? [] : [button('k-btn k-btn-small go', t('Go on'), close)]),
    )
  } else {
    const { bid } = view
    middle.className = 'middle'
    middle.replaceChildren(
      ...(bid ? [div('whose', bid.by === me ? t('Your bid') : t('Bid of {name}', { name: nameOf(bid.by) })), div('line k-pop', bidOf(bid.count, bid.face))] : [div('whose', t('Nobody has bid yet.'))]),
    )
  }
  const hand = open && me >= 0 ? open.dice[me] : view.mine
  mine.replaceChildren(...hand.map((d) => die(d, open ? (d === open.bid.face || d === 1 ? 'counts' : 'not') : round !== view.round ? 'k-drop' : '')))
  if (!open) round = view.round
  const live = kampuse.myTurn && !open && !over
  talk.classList.toggle('live', live)
  liar.classList.toggle('ready', live && !!view.bid)
  say.classList.toggle('ready', live && higher(view.bid, count, face))
  say.textContent = t(view.bid ? 'Raise' : 'Bid')
}
const bidOf = (n: number, f: number) => div('bid', div('k-num', String(n)), div('times', '×'), die(f, 'big'))

kampuse.on('view', ({ view, over }) => {
  const { shown, bid } = view
  // A call that was made while this page was open (or the one that ended the game) is looked at first.
  if (shown && shown.round > looked && (round || over)) {
    open = shown
    clearTimeout(timer)
    if (!over) timer = window.setTimeout(close, LOOK)
    kampuse.sound('dice')
  }
  if (!shown) open = null
  looked = shown?.round ?? 0
  const now = JSON.stringify([view.round, bid])
  if (now !== bidSeen) {
    least(view)
    if (bidSeen && bid) kampuse.sound('place')
    bidSeen = now
  }
  draw(view, !!over)
  set(count, face)
})
