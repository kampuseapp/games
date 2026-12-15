import { connect, type Turn } from '@kampuse/games-kit'
import { MATCH_ROUNDS, MIN_CUT_CARDS, MAX_CUT_CARDS, type Card, type View } from './rules'

const TEXT = {
  tr: {
    yourTurn: 'Sıra sende', waiting: '{name} oynuyor', watching: 'İzliyorsun',
    table: 'Masa', stock: 'Deste', cards: 'kart', hand: 'Elin', score: 'Skor', round: 'Tur {n}/3 · Dağıtım {deal}',
    pişti: 'Pişti! +{points}', capture: 'Kartları aldın', won: 'Kazandın!', lost: '{name} kazandı', draw: 'Berabere',
    goal: '3 tam deste · her turda yeni karıştırma ve kesme', tied: 'Berabere lider · {score} puan',
    matchPoint: 'Tur {round}/3 · {name} önde',
    roundResult: 'Tur {round} bitti · {results}', roundPoints: '{name} +{points}',
    endTitle: '3 tur tamamlandı', endWinner: '{name} kazandı!', endDraw: 'Maç berabere bitti',
    endOther: 'Üç turun toplamı belirlendi',
    endFoot: 'Her turda 52 kart oynandı. Tur puanları toplanıp maç galibi belirlendi.',
    shuffleTitle: 'Desteyi karıştır', shuffleHelp: 'Dağıtıcı desteyi karıştırıp kesme sırasını başlatır.', shuffleButton: 'Karıştır',
    cutTitle: 'Desteyi kes', cutHelp: 'Kesme yerini seç. Dağıtım bitince kalan son kart dağıtıcıya gider.', cutButton: 'Kes ve dağıt',
    leave: 'Masadan kalk', faceDown: 'Kapalı kart', pile: 'Yerde {n} kart', soundOn: 'Sesi kapat', soundOff: 'Sesi aç',
  },
  en: {
    yourTurn: 'Your turn', waiting: '{name} is playing', watching: 'Watching',
    table: 'Table', stock: 'Deck', cards: 'cards', hand: 'Your hand', score: 'Score', round: 'Round {n}/3 · Deal {deal}',
    pişti: 'Pişti! +{points}', capture: 'You took the cards', won: 'You won!', lost: '{name} won', draw: 'Draw',
    goal: '3 full decks · shuffle and cut before each round', tied: 'Tied for the lead · {score} points',
    matchPoint: 'Round {round}/3 · {name} leads',
    roundResult: 'Round {round} complete · {results}', roundPoints: '{name} +{points}',
    endTitle: '3 rounds complete', endWinner: '{name} wins!', endDraw: 'The match is a draw',
    endOther: 'The three-round total is final',
    endFoot: 'All 52 cards were played in each round. Round scores decide the match.',
    shuffleTitle: 'Shuffle the deck', shuffleHelp: 'The dealer shuffles, then starts the cut.', shuffleButton: 'Shuffle',
    cutTitle: 'Cut the deck', cutHelp: 'Choose the cut. The visible bottom card goes to the dealer in the final deal.', cutButton: 'Cut and deal',
    leave: 'Leave the table', faceDown: 'Face-down card', pile: '{n} cards on the table', soundOn: 'Turn sound off', soundOff: 'Turn sound on',
  },
} as const

const SUITS: Record<Card['suit'], { symbol: string; red: boolean }> = {
  clubs: { symbol: '♣', red: false }, diamonds: { symbol: '♦', red: true },
  hearts: { symbol: '♥', red: true }, spades: { symbol: '♠', red: false },
}
const SOUND_FILES = {
  contact1: new URL('./assets/contact1.wav', import.meta.url).href,
  contact2: new URL('./assets/contact2.wav', import.meta.url).href,
  shuffle: new URL('./assets/shuffle-soft.wav', import.meta.url).href,
}
const kampuse = await connect<View>('pisti')
const words = TEXT[kampuse.lang]
const app = document.querySelector<HTMLElement>('#app')!
app.innerHTML = `
  <header class="top"><button class="sound-toggle" aria-pressed="true">🔊</button><div class="brand"><span class="brand-icon">🃏</span><b>Pişti</b><small class="round"></small></div><button class="leave close" aria-label="${words.leave}">×</button></header>
  <section class="players"></section>
  <section class="match-goal" aria-label="${words.goal}">
    <div class="goal-copy"><strong class="goal-title"></strong><span class="goal-summary"></span></div>
    <div class="goal-track" role="meter" aria-valuemin="0" aria-valuemax="${MATCH_ROUNDS}" aria-valuenow="0"><span class="goal-fill"></span></div>
  </section>
  <p class="status" aria-live="polite"></p>
  <p class="round-result" aria-live="polite" hidden></p>
  <section class="ritual-panel" hidden></section>
  <section class="table" aria-label="${words.table}">
    <div class="table-layout">
      <div class="deck-area"><div class="deck-stack"></div><b class="stock-count"></b><small>${words.stock}</small></div>
      <div class="pile-area"><div class="pile"></div><small class="pile-label"></small></div>
    </div>
  </section>
  <p class="hint"></p>
  <button class="play-button" disabled>At</button>
  <section class="hand-panel"><div class="hand-heading"><h2>${words.hand}</h2><span class="hand-count"></span></div><div class="hand-area"><div class="hand"></div></div></section>
  <div class="match-end" role="dialog" aria-modal="true" aria-labelledby="end-title" hidden>
    <section class="end-card"><span class="end-medal" aria-hidden="true">🏆</span><p class="end-kicker"></p><h1 class="end-title" id="end-title"></h1><p class="end-winner"></p><div class="final-scores"></div><p class="end-foot"></p></section>
  </div>`

const status = app.querySelector<HTMLElement>('.status')!
const pile = app.querySelector<HTMLElement>('.pile')!
const pileLabel = app.querySelector<HTMLElement>('.pile-label')!
const playersEl = app.querySelector<HTMLElement>('.players')!
const handEl = app.querySelector<HTMLElement>('.hand')!
const handPanelEl = app.querySelector<HTMLElement>('.hand-panel')!
const handCountEl = app.querySelector<HTMLElement>('.hand-count')!
const stockCountEl = app.querySelector<HTMLElement>('.stock-count')!
const deckEl = app.querySelector<HTMLElement>('.deck-stack')!
const hintEl = app.querySelector<HTMLElement>('.hint')!
const playButton = app.querySelector<HTMLButtonElement>('.play-button')!
const soundButton = app.querySelector<HTMLButtonElement>('.sound-toggle')!
const roundEl = app.querySelector<HTMLElement>('.round')!
const goalEl = app.querySelector<HTMLElement>('.match-goal')!
const goalTitleEl = app.querySelector<HTMLElement>('.goal-title')!
const goalSummaryEl = app.querySelector<HTMLElement>('.goal-summary')!
const goalTrackEl = app.querySelector<HTMLElement>('.goal-track')!
const goalFillEl = app.querySelector<HTMLElement>('.goal-fill')!
const roundResultEl = app.querySelector<HTMLElement>('.round-result')!
const ritualEl = app.querySelector<HTMLElement>('.ritual-panel')!
const matchEndEl = app.querySelector<HTMLElement>('.match-end')!
const endKickerEl = app.querySelector<HTMLElement>('.end-kicker')!
const endTitleEl = app.querySelector<HTMLElement>('.end-title')!
const endWinnerEl = app.querySelector<HTMLElement>('.end-winner')!
const finalScoresEl = app.querySelector<HTMLElement>('.final-scores')!
const endFootEl = app.querySelector<HTMLElement>('.end-foot')!
let selectedCard: number | null = null
let previousSeq = -1
let previousView: View | null = null
let soundEnabled = true
let audio: AudioContext | null = null
let selectedOrigin: DOMRect | null = null
let roundTimer = 0

function scoreNames(view: View) {
  return view.teams
    ? view.teams.map((team) => team.map((side) => kampuse.players[side]?.name ?? '').join(' & '))
    : kampuse.players.map((player) => player.name)
}

function updateGoal(view: View) {
  const scores = view.liveScores
  const best = Math.max(...scores)
  const leaders = scores.flatMap((score, entity) => (score === best ? [entity] : []))
  const names = scoreNames(view)
  goalTitleEl.textContent = words.goal
  const soleLeader = leaders.length === 1
  goalSummaryEl.textContent = soleLeader
    ? words.matchPoint.replace('{name}', names[leaders[0]]).replace('{round}', String(view.round))
    : words.tied.replace('{score}', String(best))
  goalEl.classList.toggle('goal-match-point', soleLeader)
  const completedDecks = view.roundHistory.length
  const fraction = view.phase === 'finished' ? 1 : Math.min(1, (completedDecks + (view.phase === 'play' ? view.cardsPlayed / 52 : 0)) / MATCH_ROUNDS)
  goalFillEl.style.width = `${fraction * 100}%`
  goalTrackEl.setAttribute('aria-valuenow', String(Math.round(fraction * MATCH_ROUNDS)))
}

function updateMatchEnd(turn: Turn<View>, view: View) {
  if (!turn.over) {
    matchEndEl.hidden = true
    return
  }
  const names = scoreNames(view)
  const winners = turn.over.winners
  const winnerNames = winners.map((side) => kampuse.players[side]?.name ?? '').filter(Boolean)
  const winningEntities = new Set(winners.map((side) => view.teams ? side % 2 : side))
  endKickerEl.textContent = words.endTitle
  endTitleEl.textContent = winners.length ? words.endWinner.replace('{name}', winnerNames.join(' & ')) : words.endDraw
  endWinnerEl.textContent = words.endOther
  finalScoresEl.innerHTML = view.scores.map((score, entity) =>
    `<div class="final-score${winningEntities.has(entity) ? ' is-winner' : ''}"><span>${escape(names[entity] ?? '')}<small class="round-breakdown">${view.roundHistory.map((round) => `T${round.round}: +${round.points[entity] ?? 0}`).join(' · ')}</small></span><strong>${score}</strong></div>`,
  ).join('')
  endFootEl.textContent = words.endFoot
  matchEndEl.hidden = false
}
app.querySelectorAll('.leave').forEach((button) => button.addEventListener('click', () => kampuse.leave()))

function cardName(card: Card) {
  const rank = card.rank === 1 ? 'A' : card.rank === 11 ? 'J' : card.rank === 12 ? 'Q' : card.rank === 13 ? 'K' : String(card.rank)
  return { rank, ...SUITS[card.suit] }
}

function cardElement(card: Card, index?: number, enabled = false, selected = false) {
  const detail = cardName(card)
  const button = document.createElement('button')
  button.className = `card face${detail.red ? ' red' : ''}${selected ? ' selected' : ''}`
  button.type = 'button'
  button.setAttribute('aria-label', `${detail.rank}${detail.symbol}`)
  button.innerHTML = `<span>${detail.rank}</span><b>${detail.symbol}</b>`
  button.disabled = !enabled
  if (enabled && index !== undefined) button.addEventListener('click', () => {
    if (selectedCard === index) {
      selectedCard = null
      selectedOrigin = null
    } else {
      selectedCard = index
      selectedOrigin = button.getBoundingClientRect()
    }
    playSound('select')
    draw(kampuse.last)
  })
  return button
}

function draw(turn: Turn<View> | null) {
  const view = turn?.view
  if (!view || !turn) return
  const newTurn = turn.seq !== previousSeq
  const oldView = previousView
  let turnOrigin: { card: Card; rect: DOMRect } | null = null
  if (newTurn) {
    if (oldView && selectedCard !== null && selectedOrigin) {
      const card = oldView.hand[selectedCard]
      if (card) turnOrigin = { card, rect: selectedOrigin }
    }
    selectedCard = null
    selectedOrigin = null
    previousSeq = turn.seq
    if (oldView) {
      const dealing = view.round !== oldView.round || view.hand.length > oldView.hand.length
      const played = view.lastPlayedCard && (!oldView.lastPlayedCard || view.lastPlayedCard.rank !== oldView.lastPlayedCard.rank || view.lastPlayedCard.suit !== oldView.lastPlayedCard.suit)
      if (played) {
        if (view.lastCapture?.kind === 'pişti') playSound('pisti')
        else if (view.lastCapture?.kind === 'capture') playSound('capture')
        else if (turn.over) playSound(turn.over.winners.includes(kampuse.me.side) ? 'win' : 'finish')
        else playSound('play')
        if (dealing) window.setTimeout(() => playSound('deal'), 280)
      } else if (dealing) playSound('deal')
    }
  }
  const mine = !kampuse.watching && turn.turn.includes(kampuse.me.side)
  roundEl.textContent = words.round.replace('{n}', String(view.round)).replace('{deal}', String(view.dealNumber))
  handCountEl.textContent = `${view.hand.length}`
  goalEl.hidden = false
  updateGoal(view)
  updateMatchEnd(turn, view)

  const roundSummary = view.lastRound
  const completedRound = roundSummary && roundSummary.round !== oldView?.lastRound?.round
  if (newTurn && roundSummary && completedRound && !turn.over) {
    const names = scoreNames(view)
    const results = roundSummary.points.map((points, entity) =>
      words.roundPoints.replace('{name}', names[entity] ?? '').replace('{points}', String(points)),
    ).join(' · ')
    roundResultEl.textContent = words.roundResult.replace('{round}', String(roundSummary.round)).replace('{results}', results)
    roundResultEl.hidden = false
    roundResultEl.classList.remove('round-reveal')
    void roundResultEl.offsetWidth
    roundResultEl.classList.add('round-reveal')
    window.clearTimeout(roundTimer)
    roundTimer = window.setTimeout(() => {
      roundResultEl.hidden = true
      if (kampuse.last) draw(kampuse.last)
    }, 3300)
  } else if (turn.over) {
    roundResultEl.hidden = true
    window.clearTimeout(roundTimer)
  }

  playersEl.innerHTML = kampuse.players.map((player) => {
    const active = turn.turn.includes(player.side)
    const count = view.handCounts[player.side]
    const entity = view.teams ? player.side % 2 : player.side
    const points = view.liveScores[entity] ?? 0
    const captured = view.capturedCounts[entity] ?? 0
    const gained = newTurn && oldView ? points - (oldView.liveScores[entity] ?? points) : 0
    const initials = escape(player.name.trim().slice(0, 1).toLocaleUpperCase())
    return `<div class="player${active ? ' active' : ''}${player.in ? '' : ' gone'}" data-side="${player.side}">
      <span class="avatar">${initials}</span><span class="player-info"><b>${escape(player.name)}</b><small>${count} ${words.cards}</small></span><span class="score-stack"><strong class="player-score">${points}</strong><small class="captured-count">🂠 ${captured}</small></span>${gained > 0 ? `<span class="score-delta">+${gained}</span>` : ''}
    </div>`
  }).join('')

  ritualEl.hidden = view.phase !== 'shuffle' && view.phase !== 'cut'
  handPanelEl.hidden = view.phase !== 'play'
  ritualEl.innerHTML = ''
  if (view.phase === 'shuffle') {
    const dealer = escape(kampuse.players[view.dealer]?.name ?? '')
    ritualEl.innerHTML = `<span class="ritual-icon">⤨</span><div><strong>${words.shuffleTitle}</strong><small>${dealer} · ${words.shuffleHelp}</small></div><button class="ritual-action" ${mine && !turn.over ? '' : 'disabled'}>${words.shuffleButton}</button>`
    ritualEl.querySelector('.ritual-action')?.addEventListener('click', () => {
      playSound('deckShuffle')
      deckEl.classList.add('deck-shuffling')
      kampuse.move({ type: 'shuffle' })
    })
  } else if (view.phase === 'cut') {
    const cutter = escape(kampuse.players[view.cutter]?.name ?? '')
    ritualEl.innerHTML = `<span class="ritual-icon">✂</span><div class="cut-controls"><strong>${words.cutTitle}</strong><small>${cutter} · ${words.cutHelp}</small><input class="cut-slider" type="range" min="${MIN_CUT_CARDS}" max="${MAX_CUT_CARDS}" value="26" aria-label="${words.cutTitle}"><span class="cut-value">26 / 52</span></div><button class="ritual-action" ${mine && !turn.over ? '' : 'disabled'}>${words.cutButton}</button>`
    const slider = ritualEl.querySelector<HTMLInputElement>('.cut-slider')!
    const value = ritualEl.querySelector<HTMLElement>('.cut-value')!
    slider.addEventListener('input', () => { value.textContent = `${slider.value} / 52` })
    ritualEl.querySelector('.ritual-action')?.addEventListener('click', () => {
      playSound('deal')
      kampuse.move({ type: 'cut', position: Number(slider.value) })
    })
  }

  const captureStack = newTurn && view.lastCapture && oldView?.pileCount
    ? pile.querySelector<HTMLElement>('.pile-stack')?.cloneNode(true) as HTMLElement | undefined
    : undefined
  const captureFrom = captureStack ? pile.getBoundingClientRect() : null
  if (captureStack) {
    const top = pile.querySelector<HTMLElement>('.pile-top-card')
    const cloneTop = captureStack.querySelector<HTMLElement>('.pile-top-card')
    const cardRect = top?.getBoundingClientRect()
    if (cardRect) captureStack.style.setProperty('--table-card-width', `${cardRect.width}px`)
    const originalRank = top?.querySelector<HTMLElement>('span')
    const originalSuit = top?.querySelector<HTMLElement>('b')
    const clonedRank = cloneTop?.querySelector<HTMLElement>('span')
    const clonedSuit = cloneTop?.querySelector<HTMLElement>('b')
    if (originalRank && clonedRank) clonedRank.style.fontSize = getComputedStyle(originalRank).fontSize
    if (originalSuit && clonedSuit) clonedSuit.style.fontSize = getComputedStyle(originalSuit).fontSize
  }
  pile.innerHTML = ''
  let pileTopEl: HTMLButtonElement | null = null
  if (view.pileTop) {
    const stack = document.createElement('div')
    stack.className = 'pile-stack'
    const underCards = view.pileCount - 1
    for (let index = 0; index < underCards; index += 1) {
      const edge = document.createElement('span')
      edge.className = 'pile-under-card'
      edge.setAttribute('aria-hidden', 'true')
      const number = index + 1
      const sideways = ((number * 7) % 5 - 2) * 0.45
      const jitter = ((number * 11) % 7 - 3) * 0.32
      const x = number * 0.24 + sideways
      const y = number * 0.55 + jitter
      const angle = ((number * 13) % 7 - 3) * 0.28
      edge.style.transform = `translate(calc(-50% + ${x}px), calc(-50% + ${y}px)) rotate(${angle}deg)`
      if (index === underCards - 1 && newTurn && oldView && view.pileCount > oldView.pileCount) edge.classList.add('pile-layer-arrive')
      stack.append(edge)
    }
    const topCard = cardElement(view.pileTop)
    pileTopEl = topCard
    topCard.classList.add('pile-top-card')
    stack.append(topCard)
    pile.append(stack)
  }
  else pile.innerHTML = '<span class="empty-pile">—</span>'
  pileLabel.textContent = words.pile.replace('{n}', String(view.pileCount))
  stockCountEl.textContent = String(view.stockCount)
  const startingStock = 52 - 4 - view.players * 4
  const deckDepth = (view.stockCount / startingStock) * 8
  deckEl.style.setProperty('--deck-edge', `${(deckDepth * 0.55).toFixed(1)}px`)
  deckEl.style.setProperty('--deck-depth', `${deckDepth.toFixed(1)}px`)
  deckEl.classList.toggle('empty', view.stockCount === 0)
  if (newTurn && oldView && view.round !== oldView.round) deckEl.classList.add('deck-deal')
  else deckEl.classList.remove('deck-deal')
  app.querySelector('.table')?.classList.toggle('pile-capture', newTurn && !!view.lastCapture)
  hintEl.textContent = view.phase === 'play'
    ? (kampuse.lang === 'tr' ? `Tur ${view.round}/3 · Dağıtım ${view.dealNumber} · Kartını seçip masaya at.` : `Round ${view.round}/3 · Deal ${view.dealNumber} · Select and play a card.`)
    : ''
  playButton.hidden = view.phase !== 'play'
  playButton.textContent = kampuse.lang === 'tr' ? 'At' : 'Play'
  playButton.disabled = view.phase !== 'play' || !mine || turn.over !== null || selectedCard === null

  if (turn.over) {
    const winners = turn.over.winners
    if (!winners.length) status.textContent = words.draw
    else if (winners.includes(kampuse.me.side)) status.textContent = words.won
    else status.textContent = words.lost.replace('{name}', winners.map((side) => kampuse.players[side]?.name ?? '').join(' & '))
  } else if (view.lastCapture?.kind === 'pişti') status.textContent = words['pişti'].replace('{points}', String(view.lastCapture.points))
  else if (view.lastCapture?.kind === 'capture' && view.lastCapture.side === kampuse.me.side) status.textContent = words.capture
  else if (mine) status.textContent = words.yourTurn
  else status.textContent = (kampuse.watching ? `${words.watching} · ` : '') + words.waiting.replace('{name}', escape(kampuse.players[turn.turn[0]]?.name ?? ''))

  handEl.innerHTML = ''
  const dealt = newTurn && oldView && (view.round !== oldView.round || view.hand.length > oldView.hand.length)
  view.hand.forEach((card, index) => {
    const element = cardElement(card, index, view.phase === 'play' && mine && !turn.over, selectedCard === index)
    if (dealt) {
      element.classList.add('card-deal')
      element.style.setProperty('--deal-index', String(index))
    }
    handEl.append(element)
  })
  status.classList.toggle('pisti-flash', newTurn && view.lastCapture?.kind === 'pişti')
  status.classList.toggle('capture-flash', newTurn && view.lastCapture?.kind === 'capture')
  status.classList.toggle('win-flash', newTurn && !!turn.over?.winners.includes(kampuse.me.side))
  if (newTurn && oldView && view.lastPlayedCard) {
    const played = view.lastPlayedCard
    const isSelectedCard = turnOrigin && turnOrigin.card.rank === played.rank && turnOrigin.card.suit === played.suit
    const actor = app.querySelector<HTMLElement>(`.player[data-side="${view.lastPlayedSide}"]`)
    const from = isSelectedCard && turnOrigin ? turnOrigin.rect : actor?.getBoundingClientRect()
    if (from) {
      if (pileTopEl && !view.lastCapture) pileTopEl.classList.add('pile-arriving-hidden')
      const captureTarget = view.lastCapture
        ? app.querySelector<HTMLElement>(`.player[data-side="${view.lastCapture.side}"] .score-stack`)?.getBoundingClientRect() ?? null
        : null
      if (captureStack && captureFrom && captureTarget) animateCollectedPile(captureStack, captureFrom, captureTarget)
      animateCardToTable(played, from, pile.getBoundingClientRect(), !!view.lastCapture, pileTopEl, isSelectedCard === true, deckEl.getBoundingClientRect(), captureTarget)
    }
  }
  previousView = view
}

playButton.addEventListener('click', () => {
  if (selectedCard !== null) kampuse.move({ type: 'play', card: selectedCard })
})

function playSound(kind: 'select' | 'play' | 'capture' | 'pisti' | 'deal' | 'win' | 'finish' | 'deckShuffle') {
  if (!soundEnabled) return
  try {
    const play = (file: keyof typeof SOUND_FILES, volume = 0.12) => {
      const sample = new Audio(SOUND_FILES[file])
      sample.preload = 'auto'
      sample.playbackRate = 0.99 + Math.random() * 0.02
      if ('AudioContext' in window) {
        audio ??= new AudioContext()
        if (audio.state === 'suspended') void audio.resume()
        const source = audio.createMediaElementSource(sample)
        const highPass = audio.createBiquadFilter()
        const lowPass = audio.createBiquadFilter()
        const gain = audio.createGain()
        highPass.type = 'highpass'
        highPass.frequency.value = 230
        lowPass.type = 'lowpass'
        lowPass.frequency.value = 4800
        gain.gain.value = volume
        source.connect(highPass)
        highPass.connect(lowPass)
        lowPass.connect(gain)
        gain.connect(audio.destination)
      } else sample.volume = volume
      void sample.play().catch(() => {
        // The game remains playable if audio is unavailable.
      })
    }
    switch (kind) {
      case 'select': play('contact1', 0.075); break
      case 'play': play('contact2', 0.14); break
      case 'deal': play('shuffle', 0.12); window.setTimeout(() => play('contact1', 0.08), 170); break
      case 'capture': play('contact2', 0.13); window.setTimeout(() => play('shuffle', 0.075), 110); break
      case 'pisti': play('contact2', 0.17); window.setTimeout(() => play('contact1', 0.095), 100); break
      case 'win': play('shuffle', 0.1); window.setTimeout(() => play('contact2', 0.1), 180); break
      case 'finish': play('shuffle', 0.095); break
      case 'deckShuffle':
        for (let i = 0; i < 4; i += 1) window.setTimeout(() => play(i % 2 ? 'contact1' : 'shuffle', 0.11), i * 150)
        break
    }
  } catch {
    // The game remains playable if audio is unavailable.
  }
}

function animateCollectedPile(stack: HTMLElement, from: DOMRect, target: DOMRect) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  stack.style.position = 'fixed'
  stack.style.zIndex = '30'
  stack.style.left = `${from.left}px`
  stack.style.top = `${from.top}px`
  stack.style.width = `${from.width}px`
  stack.style.height = `${from.height}px`
  stack.style.margin = '0'
  stack.style.pointerEvents = 'none'
  document.body.append(stack)
  const dx = target.left + target.width / 2 - (from.left + from.width / 2)
  const dy = target.top + target.height / 2 - (from.top + from.height / 2)
  const scale = Math.max(.22, Math.min(.42, target.width / from.width * .9, target.height / from.height * 1.3))
  const motion = stack.animate([
    { transform: 'translate(0, 0) rotate(0deg) scale(1)', opacity: 1, offset: 0 },
    { transform: `translate(${dx * .55}px, ${dy * .55 - 18}px) rotate(-3deg) scale(${(1 + scale) / 2})`, opacity: 1, offset: .58 },
    { transform: `translate(${dx}px, ${dy}px) rotate(7deg) scale(${scale})`, opacity: .05, offset: 1 },
  ], { duration: 480, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' })
  motion.onfinish = () => stack.remove()
}

function animateCardToTable(card: Card, from: DOMRect, pileBounds: DOMRect, captured: boolean, pileTop: HTMLButtonElement | null, fromHand: boolean, cardSize: DOMRect, captureTarget: DOMRect | null) {
  const settlePile = () => pileTop?.classList.remove('pile-arriving-hidden')
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    settlePile()
    return
  }
  const captureWidth = cardSize.width * .42
  const captureHeight = cardSize.height * .42
  const target = captureTarget
    ? new DOMRect(captureTarget.left + captureTarget.width / 2 - captureWidth / 2, captureTarget.top + captureTarget.height / 2 - captureHeight / 2, captureWidth, captureHeight)
    : pileTop?.getBoundingClientRect() ?? new DOMRect(
        pileBounds.left + pileBounds.width / 2 - cardSize.width / 2,
        pileBounds.top + pileBounds.height / 2 - cardSize.height / 2,
        cardSize.width,
        cardSize.height,
      )
  // Opponents' cards start at their player chip, so use a hand-card-sized
  // shape there; our own card starts at its actual responsive hand size.
  const startWidth = fromHand ? from.width : Math.max(48, Math.min(82, app.clientWidth * 0.07))
  const startHeight = fromHand ? from.height : startWidth * (69 / 48)
  const midWidth = startWidth + (target.width - startWidth) * 0.58
  const midHeight = startHeight + (target.height - startHeight) * 0.58
  const sourceCard = handEl.querySelector<HTMLElement>('.card')
  const targetRank = pileTop?.querySelector<HTMLElement>('span')
  const targetSuit = pileTop?.querySelector<HTMLElement>('b')
  const sourceRank = sourceCard?.querySelector<HTMLElement>('span')
  const sourceSuit = sourceCard?.querySelector<HTMLElement>('b')
  const rankStart = sourceRank ? getComputedStyle(sourceRank).fontSize : ''
  const suitStart = sourceSuit ? getComputedStyle(sourceSuit).fontSize : ''
  const rankEnd = targetRank ? getComputedStyle(targetRank).fontSize : rankStart
  const suitEnd = targetSuit ? getComputedStyle(targetSuit).fontSize : suitStart
  const flight = cardElement(card)
  flight.classList.add('flight-card')
  flight.disabled = true
  flight.setAttribute('aria-hidden', 'true')
  flight.style.width = `${startWidth}px`
  flight.style.height = `${startHeight}px`
  const flightRank = flight.querySelector<HTMLElement>('span')
  const flightSuit = flight.querySelector<HTMLElement>('b')
  if (rankStart) flightRank!.style.fontSize = rankStart
  if (suitStart) flightSuit!.style.fontSize = suitStart
  flight.style.left = `${from.left + from.width / 2 - startWidth / 2}px`
  flight.style.top = `${from.top + from.height / 2 - startHeight / 2}px`
  document.body.append(flight)
  const dx = target.left + target.width / 2 - (from.left + from.width / 2)
  const dy = target.top + target.height / 2 - (from.top + from.height / 2)
  const timing: KeyframeAnimationOptions = { duration: 390, easing: 'cubic-bezier(.22,.65,.35,1)', fill: 'forwards' }
  const motion = flight.animate([
    { width: `${startWidth}px`, height: `${startHeight}px`, transform: 'translate(0, 0) rotate(-3deg)', offset: 0 },
    { width: `${midWidth}px`, height: `${midHeight}px`, transform: `translate(${dx * 0.52}px, ${dy * 0.52 - 24}px) rotate(5deg)`, offset: 0.58 },
    { width: `${target.width}px`, height: `${target.height}px`, transform: `translate(${dx}px, ${dy}px) rotate(${captured ? 1 : -2}deg)`, opacity: captured ? 0.25 : 1, offset: 1 },
  ], timing)
  if (flightRank && rankEnd) flightRank.animate([{ fontSize: rankStart || getComputedStyle(flightRank).fontSize }, { fontSize: rankEnd }], timing)
  if (flightSuit && suitEnd) flightSuit.animate([{ fontSize: suitStart || getComputedStyle(flightSuit).fontSize }, { fontSize: suitEnd }], timing)
  motion.onfinish = () => {
    flight.remove()
    settlePile()
  }
}

function updateSoundButton() {
  soundButton.textContent = soundEnabled ? '🔊' : '🔇'
  soundButton.setAttribute('aria-pressed', String(soundEnabled))
  soundButton.setAttribute('aria-label', soundEnabled ? words.soundOn : words.soundOff)
}
soundButton.addEventListener('click', () => {
  soundEnabled = !soundEnabled
  updateSoundButton()
  if (soundEnabled) playSound('select')
})
updateSoundButton()

function escape(text: string) {
  return text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)
}

let clockTimer = 0
kampuse.on('refused', (reason) => {
  status.textContent = reason
  window.clearTimeout(clockTimer)
  clockTimer = window.setTimeout(() => kampuse.last && draw(kampuse.last), 1500)
})
kampuse.on('view', draw)
kampuse.on('players', () => draw(kampuse.last))
kampuse.on('pause', () => window.clearInterval(clockTimer))
kampuse.on('resume', () => draw(kampuse.last))
draw(kampuse.last)
