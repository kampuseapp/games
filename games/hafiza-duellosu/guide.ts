import { defineGuide } from '@kampuse/games-kit/guide'
import rules, { type State } from './rules'

const CARDS = [3, 0, 7, 5, 1, 4, 0, 8, 9, 2, 6, 1, 5, 3, 8, 2, 4, 9, 7, 6]
/** The cards as they lie, with these pairs taken by side. */
const table = (taken: Record<number, number> = {}): State => ({ cards: CARDS, owner: CARDS.map((c) => taken[c] ?? null), next: 0, here: [true, true], first: null, missed: null, seen: [], again: false, late: null, winners: null })
const card = (n: number) => ({ tap: `[data-card="${n}"]` })

export default defineGuide(rules, [
  { state: table(), play: [card(5), card(16)] },
  { state: table({ 4: 0 }), play: [card(1), card(6)] },
  { state: table({ 4: 0, 0: 0 }), play: [card(9), card(14), { wait: 900 }] },
  { state: table({ 0: 0, 1: 0, 2: 1, 3: 0, 4: 0, 5: 1, 6: 1, 7: 1, 9: 0 }), play: [card(7), card(14)] },
])
