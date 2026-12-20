import { defineRules, refuse } from '@kampuse/games-kit/rules'
import {
  BOARD_SIZE,
  LETTER_POINTS,
  LETTER_SET,
  WORDS,
  WORDS_BY_CHAR,
  WORD_SET,
  bonusAt,
  createBag,
  toTrUpper,
} from './words'

export type BoardCell = {
  letter: string
  points: number
  blank?: boolean
} | null

export type PlayRecord = {
  side: number
  word: string
  points: number
  kind: 'place' | 'pass' | 'swap'
}

export type State = {
  board: BoardCell[]
  bag: string[]
  racks: string[][]
  scores: number[]
  active: boolean[]
  next: number
  passes: number
  history: PlayRecord[]
  lastPlacements: number[]
  winners: number[] | null
}

export type Placement = {
  index: number
  rackIndex: number
  as?: string
}

export type Move =
  | { kind: 'place'; tiles: Placement[] }
  | { kind: 'swap'; rackIndices: number[] }
  | { kind: 'pass' }

export type View = {
  board: BoardCell[]
  rack: string[]
  rackCounts: number[]
  bagCount: number
  scores: number[]
  active: boolean[]
  history: PlayRecord[]
  lastPlacements: number[]
}

const CENTER = 7 * BOARD_SIZE + 7
const RACK_SIZE = 7

function shuffle<T>(arr: T[], ctx: { random(): number }): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(ctx.random() * (i + 1))
    const tmp = arr[i]
    arr[i] = arr[j]
    arr[j] = tmp
  }
  return arr
}

function drawTiles(bag: string[], count: number): string[] {
  const drawn: string[] = []
  while (drawn.length < count && bag.length > 0) {
    drawn.push(bag.pop()!)
  }
  return drawn
}

function activeSides(active: boolean[]): number[] {
  const res: number[] = []
  for (let i = 0; i < active.length; i++) {
    if (active[i]) res.push(i)
  }
  return res
}

function nextActive(active: boolean[], from: number): number {
  const n = active.length
  for (let i = 1; i <= n; i++) {
    const idx = (from + i) % n
    if (active[idx]) return idx
  }
  return from
}

function topWinners(scores: number[], active: boolean[]): number[] {
  let best = -Infinity
  let winners: number[] = []
  for (let i = 0; i < scores.length; i++) {
    if (!active[i]) continue
    if (scores[i] > best) {
      best = scores[i]
      winners = [i]
    } else if (scores[i] === best) {
      winners.push(i)
    }
  }
  return winners.length === 1 ? winners : []
}

function validateAndScore(
  board: BoardCell[],
  rack: string[],
  placements: Placement[],
): { ok: true; score: number; mainWord: string; placedMap: Map<number, NonNullable<BoardCell>> } | { ok: false; reason: string } {
  if (!Array.isArray(placements) || placements.length === 0 || placements.length > RACK_SIZE) {
    return { ok: false, reason: 'Place at least one tile.' }
  }

  const placedMap = new Map<number, NonNullable<BoardCell>>()
  const usedRack = new Set<number>()
  let minR = BOARD_SIZE
  let maxR = -1
  let minC = BOARD_SIZE
  let maxC = -1

  for (const p of placements) {
    if (
      typeof p !== 'object' ||
      p === null ||
      !Number.isInteger(p.index) ||
      p.index < 0 ||
      p.index >= BOARD_SIZE * BOARD_SIZE ||
      !Number.isInteger(p.rackIndex) ||
      p.rackIndex < 0 ||
      p.rackIndex >= rack.length
    ) {
      return { ok: false, reason: 'Invalid tile placement.' }
    }
    if (placedMap.has(p.index) || board[p.index] !== null) {
      return { ok: false, reason: 'Square is already occupied.' }
    }
    if (usedRack.has(p.rackIndex)) {
      return { ok: false, reason: 'Invalid tile placement.' }
    }
    usedRack.add(p.rackIndex)

    const rawTile = rack[p.rackIndex]
    let letter = rawTile
    let blank = false
    if (rawTile === '*') {
      if (typeof p.as !== 'string') return { ok: false, reason: 'Choose a letter for the joker.' }
      const norm = toTrUpper(p.as)
      if (!LETTER_SET.has(norm)) return { ok: false, reason: 'Choose a letter for the joker.' }
      letter = norm
      blank = true
    }

    placedMap.set(p.index, {
      letter,
      points: blank ? 0 : LETTER_POINTS[letter] ?? 0,
      ...(blank ? { blank: true } : {}),
    })

    const r = Math.floor(p.index / BOARD_SIZE)
    const c = p.index % BOARD_SIZE
    if (r < minR) minR = r
    if (r > maxR) maxR = r
    if (c < minC) minC = c
    if (c > maxC) maxC = c
  }

  const sameRow = minR === maxR
  const sameCol = minC === maxC
  if (!sameRow && !sameCol) {
    return { ok: false, reason: 'Tiles must be in a single line.' }
  }

  const cellAt = (r: number, c: number): BoardCell => {
    if (r < 0 || r >= BOARD_SIZE || c < 0 || c >= BOARD_SIZE) return null
    const idx = r * BOARD_SIZE + c
    return placedMap.get(idx) ?? board[idx]
  }

  const boardEmpty = board[CENTER] === null
  if (boardEmpty) {
    if (!placedMap.has(CENTER)) return { ok: false, reason: 'First word must cover the center star.' }
    if (placements.length < 2) return { ok: false, reason: 'First word needs at least 2 letters.' }
  } else {
    // Must touch at least one existing board tile orthogonally
    let touches = false
    for (const idx of placedMap.keys()) {
      const r = Math.floor(idx / BOARD_SIZE)
      const c = idx % BOARD_SIZE
      if (
        (r > 0 && board[(r - 1) * BOARD_SIZE + c] !== null) ||
        (r < BOARD_SIZE - 1 && board[(r + 1) * BOARD_SIZE + c] !== null) ||
        (c > 0 && board[r * BOARD_SIZE + (c - 1)] !== null) ||
        (c < BOARD_SIZE - 1 && board[r * BOARD_SIZE + (c + 1)] !== null)
      ) {
        touches = true
        break
      }
    }
    if (!touches) return { ok: false, reason: 'Word must connect to existing tiles.' }
  }

  // Check contiguity between min and max
  if (sameRow) {
    for (let c = minC; c <= maxC; c++) {
      if (!cellAt(minR, c)) return { ok: false, reason: 'Tiles cannot have gaps.' }
    }
  } else {
    for (let r = minR; r <= maxR; r++) {
      if (!cellAt(r, minC)) return { ok: false, reason: 'Tiles cannot have gaps.' }
    }
  }

  const readWord = (startR: number, startC: number, dr: number, dc: number) => {
    let r = startR
    let c = startC
    while (cellAt(r - dr, c - dc)) {
      r -= dr
      c -= dc
    }
    let word = ''
    let wordPoints = 0
    let wordMult = 1
    let len = 0
    while (true) {
      const cell = cellAt(r, c)
      if (!cell) break
      len++
      word += cell.letter
      const idx = r * BOARD_SIZE + c
      if (placedMap.has(idx)) {
        const bonus = bonusAt(r, c)
        const letterMult = bonus === 'H3' ? 3 : bonus === 'H2' ? 2 : 1
        wordPoints += cell.points * letterMult
        if (bonus === 'K3') wordMult *= 3
        else if (bonus === 'K2' || bonus === 'STAR') wordMult *= 2
      } else {
        wordPoints += cell.points
      }
      r += dr
      c += dc
    }
    return { word, points: wordPoints * wordMult, len }
  }

  let totalScore = 0
  let mainWord = ''

  if (placements.length === 1) {
    const r = minR
    const c = minC
    const horiz = readWord(r, c, 0, 1)
    const vert = readWord(r, c, 1, 0)
    if (horiz.len < 2 && vert.len < 2) {
      return { ok: false, reason: 'Word must be at least 2 letters.' }
    }
    if (horiz.len >= 2) {
      if (!WORD_SET.has(horiz.word)) return { ok: false, reason: 'Not in word list.' }
      totalScore += horiz.points
      mainWord = horiz.word
    }
    if (vert.len >= 2) {
      if (!WORD_SET.has(vert.word)) return { ok: false, reason: 'Not in word list.' }
      totalScore += vert.points
      if (!mainWord) mainWord = vert.word
    }
  } else {
    const dr = sameRow ? 0 : 1
    const dc = sameRow ? 1 : 0
    const main = readWord(minR, minC, dr, dc)
    if (main.len < 2) return { ok: false, reason: 'Word must be at least 2 letters.' }
    if (!WORD_SET.has(main.word)) return { ok: false, reason: 'Not in word list.' }
    totalScore += main.points
    mainWord = main.word

    for (const idx of placedMap.keys()) {
      const r = Math.floor(idx / BOARD_SIZE)
      const c = idx % BOARD_SIZE
      const cross = readWord(r, c, dc, dr)
      if (cross.len >= 2) {
        if (!WORD_SET.has(cross.word)) return { ok: false, reason: 'Not in word list.' }
        totalScore += cross.points
      }
    }
  }

  if (placements.length === RACK_SIZE) totalScore += 50

  return { ok: true, score: totalScore, mainWord, placedMap }
}

function tryBuildPlacementsFromWord(
  board: BoardCell[],
  rack: string[],
  word: string,
  startR: number,
  startC: number,
  dr: number,
  dc: number,
): Placement[] | null {
  const endR = startR + dr * (word.length - 1)
  const endC = startC + dc * (word.length - 1)
  if (startR < 0 || startC < 0 || endR >= BOARD_SIZE || endC >= BOARD_SIZE) return null

  const usedRack = new Set<number>()
  const placements: Placement[] = []

  for (let i = 0; i < word.length; i++) {
    const r = startR + dr * i
    const c = startC + dc * i
    const idx = r * BOARD_SIZE + c
    const ch = word[i]
    const existing = board[idx]
    if (existing) {
      if (existing.letter !== ch) return null
    } else {
      let found = -1
      for (let k = 0; k < rack.length; k++) {
        if (!usedRack.has(k) && rack[k] === ch) {
          found = k
          break
        }
      }
      if (found === -1) {
        for (let k = 0; k < rack.length; k++) {
          if (!usedRack.has(k) && rack[k] === '*') {
            found = k
            break
          }
        }
      }
      if (found === -1) return null
      usedRack.add(found)
      placements.push(rack[found] === '*' ? { index: idx, rackIndex: found, as: ch } : { index: idx, rackIndex: found })
    }
  }

  if (placements.length === 0) return null
  return placements
}

export default defineRules<State, Move, View>({
  setup(ctx) {
    const bag = shuffle(createBag(), ctx)
    const racks: string[][] = []
    for (let i = 0; i < ctx.players; i++) {
      racks.push(drawTiles(bag, RACK_SIZE))
    }
    return {
      board: Array<BoardCell>(BOARD_SIZE * BOARD_SIZE).fill(null),
      bag,
      racks,
      scores: Array<number>(ctx.players).fill(0),
      active: Array<boolean>(ctx.players).fill(true),
      next: Math.floor(ctx.random() * ctx.players),
      passes: 0,
      history: [],
      lastPlacements: [],
      winners: null,
    }
  },

  turn: (state) => (state.winners ? [] : [state.next]),

  move(state, side, move, ctx) {
    if (typeof move !== 'object' || move === null) return refuse('Invalid move.')

    if (move.kind === 'pass') {
      state.passes += 1
      state.lastPlacements = []
      state.history.push({ side, word: '-', points: 0, kind: 'pass' })
      const activeCount = activeSides(state.active).length
      if (state.passes >= activeCount * 2) {
        state.winners = topWinners(state.scores, state.active)
        return state
      }
      state.next = nextActive(state.active, side)
      return state
    }

    if (move.kind === 'swap') {
      if (state.bag.length === 0) return refuse('No tiles left in the bag.')
      if (!Array.isArray(move.rackIndices) || move.rackIndices.length === 0) {
        return refuse('Select tiles to swap.')
      }
      const rack = state.racks[side]
      const unique = new Set<number>()
      for (const idx of move.rackIndices) {
        if (!Number.isInteger(idx) || idx < 0 || idx >= rack.length || unique.has(idx)) {
          return refuse('Invalid tile selection.')
        }
        unique.add(idx)
      }
      if (unique.size > state.bag.length) return refuse('Not enough tiles in the bag.')

      const returned: string[] = []
      const kept: string[] = []
      for (let i = 0; i < rack.length; i++) {
        if (unique.has(i)) returned.push(rack[i])
        else kept.push(rack[i])
      }
      const drawn = drawTiles(state.bag, returned.length)
      state.bag.push(...returned)
      shuffle(state.bag, ctx)
      state.racks[side] = [...kept, ...drawn]
      state.passes += 1
      state.lastPlacements = []
      state.history.push({ side, word: `${returned.length}`, points: 0, kind: 'swap' })

      const activeCount = activeSides(state.active).length
      if (state.passes >= activeCount * 2) {
        state.winners = topWinners(state.scores, state.active)
        return state
      }
      state.next = nextActive(state.active, side)
      return state
    }

    if (move.kind === 'place') {
      const rack = state.racks[side]
      const res = validateAndScore(state.board, rack, move.tiles)
      if (!res.ok) return refuse(res.reason)

      const usedRack = new Set<number>()
      const placedIndices: number[] = []
      for (const p of move.tiles) {
        usedRack.add(p.rackIndex)
        placedIndices.push(p.index)
      }
      for (const [idx, cell] of res.placedMap.entries()) {
        state.board[idx] = cell
      }

      const kept = rack.filter((_, i) => !usedRack.has(i))
      const drawn = drawTiles(state.bag, RACK_SIZE - kept.length)
      state.racks[side] = [...kept, ...drawn]
      state.scores[side] += res.score
      state.passes = 0
      state.lastPlacements = placedIndices
      state.history.push({ side, word: res.mainWord, points: res.score, kind: 'place' })

      if (state.racks[side].length === 0 && state.bag.length === 0) {
        let bonus = 0
        for (let i = 0; i < state.racks.length; i++) {
          if (i !== side && state.active[i]) {
            for (const t of state.racks[i]) bonus += LETTER_POINTS[t] ?? 0
          }
        }
        state.scores[side] += bonus
        state.winners = topWinners(state.scores, state.active)
        return state
      }

      state.next = nextActive(state.active, side)
      return state
    }

    return refuse('Invalid move.')
  },

  moves(state, side) {
    if (state.winners !== null || state.next !== side) return []
    const rack = state.racks[side]
    const out: Move[] = [{ kind: 'pass' }]
    const MAX_PLACE_MOVES = 6

    if (state.board[CENTER] === null) {
      for (const w of WORDS) {
        if (w.length < 2 || w.length > 7) continue
        const tiles = tryBuildPlacementsFromWord(state.board, rack, w, 7, 7, 0, 1)
        if (tiles) {
          out.push({ kind: 'place', tiles })
          if (out.length > MAX_PLACE_MOVES) break
        }
      }
      return out
    }

    // Collect occupied anchor cells (limit to first 6 to stay well under 50ms)
    const anchors: { r: number; c: number; letter: string }[] = []
    for (let idx = 0; idx < state.board.length; idx++) {
      const cell = state.board[idx]
      if (cell) {
        anchors.push({ r: Math.floor(idx / BOARD_SIZE), c: idx % BOARD_SIZE, letter: cell.letter })
        if (anchors.length >= 6) break
      }
    }

    for (const a of anchors) {
      const candidates = WORDS_BY_CHAR.get(a.letter) ?? []
      const limit = Math.min(candidates.length, 600)
      for (let i = 0; i < limit; i++) {
        const w = candidates[i]
        const pos = w.indexOf(a.letter)
        if (pos === -1) continue

        for (const [dr, dc] of [[0, 1], [1, 0]] as const) {
          const tiles = tryBuildPlacementsFromWord(state.board, rack, w, a.r - dr * pos, a.c - dc * pos, dr, dc)
          if (tiles && validateAndScore(state.board, rack, tiles).ok) {
            out.push({ kind: 'place', tiles })
            if (out.length > MAX_PLACE_MOVES) return out
          }
        }
      }
    }

    return out
  },

  view(state, side) {
    return {
      board: state.board,
      rack: side === null ? [] : state.racks[side] ?? [],
      rackCounts: state.racks.map((r) => r.length),
      bagCount: state.bag.length,
      scores: state.scores,
      active: state.active,
      history: state.history.slice(-12),
      lastPlacements: state.lastPlacements,
    }
  },

  result: (state) => (state.winners ? { winners: state.winners } : null),

  timeout(state, side) {
    if (state.winners !== null) return state
    state.passes += 1
    state.lastPlacements = []
    state.history.push({ side, word: '-', points: 0, kind: 'pass' })
    const activeCount = activeSides(state.active).length
    if (state.passes >= activeCount * 2) {
      state.winners = topWinners(state.scores, state.active)
      return state
    }
    state.next = nextActive(state.active, side)
    return state
  },

  leave(state, side) {
    if (state.winners !== null) return state
    state.active[side] = false
    const remaining = activeSides(state.active)
    if (remaining.length <= 1) {
      state.winners = remaining
      return state
    }
    if (state.next === side) {
      state.next = nextActive(state.active, side)
    }
    return state
  },
})
