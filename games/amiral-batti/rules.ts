// Amiral Battı: Kampuse runs these rules so a changed screen cannot cheat.
import { defineRules, refuse } from '@kampuse/games-kit/rules'

export const SIZE = 8
export const FLEET = [4, 3, 3, 2]
const CELLS = SIZE * SIZE

export type Dir = 'h' | 'v'
export type Shot = null | 'miss' | 'hit'
export type Ship = { row: number; col: number; dir: Dir; cells: number[] }
export type Phase = 'place' | 'battle'

export type State = {
  size: number
  fleet: number[]
  ships: (Ship | null)[][]
  /** shots[side][cell]: what that side has fired at the other board. */
  shots: Shot[][]
  ready: boolean[]
  phase: Phase
  next: 0 | 1
  last: { side: number; cell: number; result: 'miss' | 'hit' | 'sunk' } | null
  winners: number[] | null
}

export type Move =
  | { type: 'place'; ship: number; row: number; col: number; dir: Dir }
  | { type: 'shift'; ship: number; row: number; col: number; dir: Dir }
  | { type: 'rotate'; ship: number }
  | { type: 'lift'; ship: number }
  | { type: 'random' }
  | { type: 'ready' }
  | { type: 'fire'; cell: number }

export type ShipView = { ship: number; length: number; cells: number[]; hits: boolean[]; sunk: boolean }

export type View = {
  size: number
  fleet: number[]
  phase: Phase
  ready: boolean[]
  /** Own fleet. Empty for a watcher. */
  mine: ShipView[]
  /** Shots the opponent has fired at you. */
  incoming: Shot[]
  /** Shots you have fired, with sunk ships marked. */
  shots: Array<Shot | 'sunk'>
  /** Lengths of enemy ships you have sunk. */
  sunk: number[]
  /** Both boards for a watcher: shot maps only, plus ships already sunk. */
  watch: { shots: Array<Shot | 'sunk'>; sunkCells: number[] }[] | null
  next: number | null
  last: State['last']
}

const other = (side: number) => (side === 0 ? 1 : 0)

function emptyShots(): Shot[] {
  return Array.from({ length: CELLS }, () => null)
}

function shipCells(row: number, col: number, dir: Dir, length: number): number[] | null {
  if (!Number.isInteger(row) || !Number.isInteger(col) || (dir !== 'h' && dir !== 'v')) return null
  const cells: number[] = []
  for (let i = 0; i < length; i++) {
    const r = dir === 'v' ? row + i : row
    const c = dir === 'h' ? col + i : col
    if (r < 0 || c < 0 || r >= SIZE || c >= SIZE) return null
    cells.push(r * SIZE + c)
  }
  return cells
}

function occupied(ships: (Ship | null)[], skip = -1): Set<number> {
  const taken = new Set<number>()
  ships.forEach((ship, index) => {
    if (!ship || index === skip) return
    for (const cell of ship.cells) taken.add(cell)
  })
  return taken
}

function canPlace(ships: (Ship | null)[], ship: number, row: number, col: number, dir: Dir, ignore = -1): number[] | null {
  const length = FLEET[ship]
  if (length === undefined) return null
  if (ignore < 0 && ships[ship]) return null
  const cells = shipCells(row, col, dir, length)
  if (!cells) return null
  const taken = occupied(ships, ignore)
  return cells.every((cell) => !taken.has(cell)) ? cells : null
}

function allPlaced(ships: (Ship | null)[]): boolean {
  return ships.every((ship) => ship !== null)
}

function shipViews(ships: (Ship | null)[], incoming: Shot[]): ShipView[] {
  return ships.flatMap((ship, index) => {
    if (!ship) return []
    const hits = ship.cells.map((cell) => incoming[cell] === 'hit')
    return [{ ship: index, length: ship.cells.length, cells: [...ship.cells], hits, sunk: hits.every(Boolean) }]
  })
}

function sunkCells(ships: (Ship | null)[], incoming: Shot[]): number[] {
  return shipViews(ships, incoming).flatMap((ship) => (ship.sunk ? ship.cells : []))
}

function shotMap(shots: Shot[], sunk: number[]): Array<Shot | 'sunk'> {
  const marked = new Set(sunk)
  return shots.map((shot, cell) => (shot === 'hit' && marked.has(cell) ? 'sunk' : shot))
}

function fleetSunk(ships: (Ship | null)[], incoming: Shot[]): boolean {
  return ships.every((ship) => ship !== null && ship.cells.every((cell) => incoming[cell] === 'hit'))
}

function placeRandom(state: State, side: number, random: () => number): boolean {
  for (let attempt = 0; attempt < 40; attempt++) {
    const next: (Ship | null)[] = FLEET.map(() => null)
    let ok = true
    for (let ship = 0; ship < FLEET.length; ship++) {
      const spots: { row: number; col: number; dir: Dir; cells: number[] }[] = []
      for (const dir of ['h', 'v'] as const) {
        for (let row = 0; row < SIZE; row++) {
          for (let col = 0; col < SIZE; col++) {
            const cells = canPlace(next, ship, row, col, dir)
            if (cells) spots.push({ row, col, dir, cells })
          }
        }
      }
      if (!spots.length) {
        ok = false
        break
      }
      const pick = spots[Math.floor(random() * spots.length)]
      next[ship] = { row: pick.row, col: pick.col, dir: pick.dir, cells: pick.cells }
    }
    if (ok) {
      state.ships[side] = next
      return true
    }
  }
  return false
}

function openCells(shots: Shot[]): number[] {
  return shots.flatMap((shot, cell) => (shot === null ? [cell] : []))
}

function neighbors(cell: number): number[] {
  const row = Math.floor(cell / SIZE)
  const col = cell % SIZE
  const next: number[] = []
  if (col > 0) next.push(cell - 1)
  if (col < SIZE - 1) next.push(cell + 1)
  if (row > 0) next.push(cell - SIZE)
  if (row < SIZE - 1) next.push(cell + SIZE)
  return next
}

/** Open cells that continue a line of two or more unsunk hits. */
function lineEnds(hits: Set<number>, open: Set<number>): number[] {
  const cells = new Set<number>()
  for (const cell of hits) {
    const row = Math.floor(cell / SIZE)
    const col = cell % SIZE
    if (col < SIZE - 1 && hits.has(cell + 1) && (col === 0 || !hits.has(cell - 1))) {
      if (col > 0 && open.has(cell - 1)) cells.add(cell - 1)
      let end = cell
      while (end % SIZE < SIZE - 1 && hits.has(end + 1)) end += 1
      if (end % SIZE < SIZE - 1 && open.has(end + 1)) cells.add(end + 1)
    }
    if (row < SIZE - 1 && hits.has(cell + SIZE) && (row === 0 || !hits.has(cell - SIZE))) {
      if (row > 0 && open.has(cell - SIZE)) cells.add(cell - SIZE)
      let end = cell
      while (Math.floor(end / SIZE) < SIZE - 1 && hits.has(end + SIZE)) end += SIZE
      if (Math.floor(end / SIZE) < SIZE - 1 && open.has(end + SIZE)) cells.add(end + SIZE)
    }
  }
  return [...cells].sort((a, b) => a - b)
}

/** Hunt unsunk hits: follow a line first, otherwise try the cells around each fire. */
function huntCells(state: State, side: number): number[] {
  const shots = state.shots[side]
  const sunk = new Set(sunkCells(state.ships[other(side)], shots))
  const hits = shots.flatMap((shot, cell) => (shot === 'hit' && !sunk.has(cell) ? [cell] : []))
  if (!hits.length) return openCells(shots)
  const open = new Set(openCells(shots))
  const along = lineEnds(new Set(hits), open)
  if (along.length) return along
  const targets = [...new Set(hits.flatMap(neighbors))].filter((cell) => open.has(cell)).sort((a, b) => a - b)
  return targets.length ? targets : openCells(shots)
}

function fire(state: State, side: number, cell: number): State {
  const target = other(side)
  const hit = state.ships[target].some((ship) => ship?.cells.includes(cell))
  state.shots[side][cell] = hit ? 'hit' : 'miss'
  const sunkShip = hit && state.ships[target].some((ship) => ship?.cells.includes(cell) && ship.cells.every((at) => state.shots[side][at] === 'hit'))
  state.last = { side, cell, result: sunkShip ? 'sunk' : hit ? 'hit' : 'miss' }
  if (fleetSunk(state.ships[target], state.shots[side])) {
    state.winners = [side]
    return state
  }
  if (!hit) state.next = target as 0 | 1
  return state
}

export default defineRules<State, Move, View>({
  setup(ctx) {
    return {
      size: SIZE,
      fleet: [...FLEET],
      ships: [FLEET.map(() => null), FLEET.map(() => null)],
      shots: [emptyShots(), emptyShots()],
      ready: [false, false],
      phase: 'place',
      next: ctx.random() < 0.5 ? 0 : 1,
      last: null,
      winners: null,
    }
  },

  turn(state) {
    if (state.winners) return []
    if (state.phase === 'place') return [0, 1].filter((side) => !state.ready[side])
    return [state.next]
  },

  move(state, side, move, ctx) {
    if (!move || typeof move !== 'object' || Array.isArray(move)) return refuse('Choose an action.')
    if (state.winners) return refuse('The game is over.')

    if (state.phase === 'place') {
      if (state.ready[side]) return refuse('Your fleet is already ready.')
      if (move.type === 'place') {
        if (!Number.isInteger(move.ship) || move.ship < 0 || move.ship >= FLEET.length) return refuse('Pick a ship.')
        if (state.ships[side][move.ship]) return refuse('Lift that ship first.')
        const cells = canPlace(state.ships[side], move.ship, move.row, move.col, move.dir)
        if (!cells) return refuse('That ship does not fit there.')
        state.ships[side][move.ship] = { row: move.row, col: move.col, dir: move.dir, cells }
        return state
      }
      if (move.type === 'rotate') {
        const ship = Number.isInteger(move.ship) ? state.ships[side][move.ship] : null
        if (!ship) return refuse('Pick a ship to rotate.')
        const dir: Dir = ship.dir === 'h' ? 'v' : 'h'
        const cells = canPlace(state.ships[side], move.ship, ship.row, ship.col, dir, move.ship)
        if (!cells) return refuse('That ship does not fit there.')
        state.ships[side][move.ship] = { row: ship.row, col: ship.col, dir, cells }
        return state
      }
      if (move.type === 'shift') {
        if (!Number.isInteger(move.ship) || !state.ships[side][move.ship]) return refuse('Pick a ship.')
        const cells = canPlace(state.ships[side], move.ship, move.row, move.col, move.dir, move.ship)
        if (!cells) return refuse('That ship does not fit there.')
        state.ships[side][move.ship] = { row: move.row, col: move.col, dir: move.dir, cells }
        return state
      }
      if (move.type === 'lift') {
        if (!Number.isInteger(move.ship) || !state.ships[side][move.ship]) return refuse('Pick a ship to lift.')
        state.ships[side][move.ship] = null
        return state
      }
      if (move.type === 'random') {
        if (!placeRandom(state, side, ctx.random)) return refuse('The fleet could not be placed.')
        return state
      }
      if (move.type === 'ready') {
        if (!allPlaced(state.ships[side])) return refuse('Place every ship first.')
        state.ready[side] = true
        if (state.ready[0] && state.ready[1]) state.phase = 'battle'
        return state
      }
      return refuse('Place your fleet first.')
    }

    if (move.type !== 'fire' || !Number.isInteger(move.cell) || move.cell < 0 || move.cell >= CELLS) return refuse('Pick a square.')
    if (side !== state.next) return refuse('Not your turn.')
    if (state.shots[side][move.cell] !== null) return refuse('You already fired there.')
    return fire(state, side, move.cell)
  },

  moves(state, side) {
    if (state.winners) return []
    if (state.phase === 'place') {
      if (state.ready[side]) return []
      if (allPlaced(state.ships[side])) return [{ type: 'ready' }]
      const list: Move[] = []
      state.ships[side].forEach((ship, index) => {
        if (ship) return
        for (const dir of ['h', 'v'] as const) {
          for (let row = 0; row < SIZE; row++) {
            for (let col = 0; col < SIZE; col++) {
              if (canPlace(state.ships[side], index, row, col, dir)) list.push({ type: 'place', ship: index, row, col, dir })
            }
          }
        }
      })
      list.push({ type: 'random' })
      return list
    }
    if (side !== state.next) return []
    return huntCells(state, side).map((cell) => ({ type: 'fire', cell }))
  },

  view(state, side) {
    const incomingFor = (who: number) => state.shots[other(who)]
    const watch = side === null
      ? [0, 1].map((who) => ({
          shots: shotMap(state.shots[who], sunkCells(state.ships[other(who)], state.shots[who])),
          sunkCells: sunkCells(state.ships[other(who)], state.shots[who]),
        }))
      : null
    const mine = side === null ? [] : shipViews(state.ships[side], incomingFor(side))
    const shots = side === null ? [] : shotMap(state.shots[side], sunkCells(state.ships[other(side)], state.shots[side]))
    return {
      size: state.size,
      fleet: [...state.fleet],
      phase: state.phase,
      ready: [...state.ready],
      mine,
      incoming: side === null ? emptyShots() : [...incomingFor(side)],
      shots,
      sunk: side === null ? [] : shipViews(state.ships[other(side)], state.shots[side]).filter((ship) => ship.sunk).map((ship) => ship.length),
      watch,
      next: state.phase === 'battle' && !state.winners ? state.next : null,
      last: state.last ? { ...state.last } : null,
    }
  },

  result: (state) => (state.winners ? { winners: state.winners } : null),

  timeout(state, side, ctx) {
    if (state.winners) return state
    if (state.phase === 'place') {
      if (!state.ready[side]) {
        placeRandom(state, side, ctx.random)
        state.ready[side] = true
        if (state.ready[0] && state.ready[1]) state.phase = 'battle'
      }
      return state
    }
    const open = openCells(state.shots[side])
    if (!open.length) return state
    const cell = open[Math.floor(ctx.random() * open.length)]
    return fire(state, side, cell)
  },

  leave(state, side) {
    state.winners = [other(side)]
    return state
  },
})
