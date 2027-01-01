import { defineRules, refuse } from '@kampuse/games-kit/rules'

export const ROOMS = [
  { id: 0, tr: 'Köprü', en: 'Bridge', icon: '🛸', adj: [1, 2], vent: 5 },
  { id: 1, tr: 'Kafeterya', en: 'Cafeteria', icon: '☕', adj: [0, 2, 3, 4], vent: null },
  { id: 2, tr: 'Revir', en: 'Medbay', icon: '🏥', adj: [0, 1, 5], vent: 4 },
  { id: 3, tr: 'Lab', en: 'Lab', icon: '🔬', adj: [1, 4, 5], vent: null },
  { id: 4, tr: 'Kargo', en: 'Cargo', icon: '📦', adj: [1, 3], vent: 2 },
  { id: 5, tr: 'Reaktör', en: 'Reactor', icon: '⚛️', adj: [2, 3], vent: 0 },
] as const

export type Phase = 'action' | 'meeting'

export type State = {
  impostor: number
  positions: number[]
  alive: boolean[]
  doneTasks: number[][]
  tasksDone: number
  tasksGoal: number
  bodies: number[]
  sabotage: number | null
  sabotageTurns: number
  killCooldown: number
  meetingCooldown: number
  phase: Phase
  votes: (number | null)[]
  next: number
  roundCount: number
  lastEvent: string
  eventLog: string[]
  winners: number[] | null
}

export type Move =
  | { kind: 'go'; room: number }
  | { kind: 'vent'; room: number }
  | { kind: 'task' }
  | { kind: 'sabotage' }
  | { kind: 'fix' }
  | { kind: 'eliminate'; target: number }
  | { kind: 'report' }
  | { kind: 'vote'; target: number }

export type View = {
  myRole: 'impostor' | 'crew' | null
  impostor: number | null
  /** Room index for visible players, or null when hidden by Fog of War. */
  positions: (number | null)[]
  alive: boolean[]
  myDoneRooms: number[]
  tasksDone: number
  tasksGoal: number
  /** Bodies visible in the player's current room (or all on cameras/game over). */
  bodies: number[]
  camerasActive: boolean
  sabotage: number | null
  sabotageTurns: number
  killCooldown: number
  meetingCooldown: number
  phase: Phase
  votes: (number | null)[]
  roundCount: number
  lastEvent: string
  eventLog: string[]
}

const MAX_ROUNDS = 45
const SABOTAGE_LIMIT = 5
const KILL_COOLDOWN_TURNS = 3

function pushEvent(state: State, ev: string) {
  state.lastEvent = ev
  if (!ev.startsWith('vented:') && !ev.startsWith('moved:')) {
    state.eventLog.push(ev)
    if (state.eventLog.length > 6) state.eventLog.shift()
  }
}

function aliveSides(alive: boolean[]): number[] {
  const res: number[] = []
  for (let i = 0; i < alive.length; i++) {
    if (alive[i]) res.push(i)
  }
  return res
}

function crewSides(alive: boolean[], impostor: number): number[] {
  return aliveSides(alive).filter((s) => s !== impostor)
}

function nextAlive(alive: boolean[], from: number): number {
  const n = alive.length
  for (let i = 1; i <= n; i++) {
    const idx = (from + i) % n
    if (alive[idx]) return idx
  }
  return from
}

function checkEndAfterAction(state: State): boolean {
  if (state.tasksDone >= state.tasksGoal) {
    state.winners = crewSides(state.alive, state.impostor)
    pushEvent(state, 'tasks_complete')
    return true
  }
  const crewCount = crewSides(state.alive, state.impostor).length
  if (crewCount <= 1 && state.alive[state.impostor]) {
    state.winners = [state.impostor]
    pushEvent(state, 'impostor_domination')
    return true
  }
  if (!state.alive[state.impostor]) {
    state.winners = crewSides(state.alive, state.impostor)
    pushEvent(state, 'impostor_out')
    return true
  }
  if (state.sabotage !== null && state.sabotageTurns <= 0) {
    state.winners = [state.impostor]
    pushEvent(state, 'sabotage_win')
    return true
  }
  if (state.roundCount >= MAX_ROUNDS) {
    state.winners = state.tasksDone >= Math.ceil(state.tasksGoal / 2)
      ? crewSides(state.alive, state.impostor)
      : [state.impostor]
    pushEvent(state, 'time_limit')
    return true
  }
  return false
}

function advanceActionTurn(state: State, from: number) {
  state.roundCount += 1
  if (state.meetingCooldown > 0) state.meetingCooldown -= 1
  if (state.killCooldown > 0) state.killCooldown -= 1
  if (state.sabotage !== null) state.sabotageTurns -= 1
  if (checkEndAfterAction(state)) return
  state.next = nextAlive(state.alive, from)
}

function legalMovesFor(state: State, side: number): Move[] {
  if (state.winners !== null || state.next !== side || !state.alive[side]) return []

  if (state.phase === 'meeting') {
    const out: Move[] = [{ kind: 'vote', target: -1 }]
    for (const s of aliveSides(state.alive)) {
      if (s !== side) out.push({ kind: 'vote', target: s })
    }
    return out
  }

  const out: Move[] = []
  const room = state.positions[side]
  for (const adj of ROOMS[room].adj) {
    out.push({ kind: 'go', room: adj })
  }
  if (side === state.impostor && ROOMS[room].vent !== null) {
    out.push({ kind: 'vent', room: ROOMS[room].vent })
  }
  if (room !== 1 && !state.doneTasks[side].includes(room)) {
    out.push({ kind: 'task' })
  }
  if (state.sabotage === room) {
    out.push({ kind: 'fix' })
  }
  if (side === state.impostor) {
    if (state.sabotage === null && room !== 1) {
      out.push({ kind: 'sabotage' })
    }
    if (state.killCooldown === 0) {
      for (const s of aliveSides(state.alive)) {
        if (s !== side && state.positions[s] === room) {
          out.push({ kind: 'eliminate', target: s })
        }
      }
    }
  }
  if (state.bodies.includes(room) || (room === 1 && state.meetingCooldown === 0 && state.roundCount >= 2)) {
    out.push({ kind: 'report' })
  }
  return out
}

export default defineRules<State, Move, View>({
  setup(ctx) {
    const count = ctx.players
    return {
      impostor: Math.floor(ctx.random() * count),
      positions: Array<number>(count).fill(1),
      alive: Array<boolean>(count).fill(true),
      doneTasks: Array.from({ length: count }, () => []),
      tasksDone: 0,
      tasksGoal: count === 3 ? 5 : 6,
      bodies: [],
      sabotage: null,
      sabotageTurns: 0,
      killCooldown: 2,
      meetingCooldown: 2,
      phase: 'action',
      votes: Array<number | null>(count).fill(null),
      next: 0,
      roundCount: 0,
      lastEvent: 'start',
      eventLog: [],
      winners: null,
    }
  },

  turn: (state) => (state.winners ? [] : [state.next]),

  move(state, side, move) {
    if (typeof move !== 'object' || move === null) return refuse('Invalid move.')
    if (!state.alive[side]) return refuse('You are eliminated.')

    if (state.phase === 'meeting') {
      if (move.kind !== 'vote') return refuse('Meeting in progress: vote now.')
      const target = move.target
      if (!Number.isInteger(target) || (target !== -1 && (target < 0 || target >= state.alive.length || !state.alive[target] || target === side))) {
        return refuse('Invalid vote target.')
      }
      state.votes[side] = target

      const active = aliveSides(state.alive)
      const allVoted = active.every((s) => state.votes[s] !== null)
      if (!allVoted) {
        state.next = nextAlive(state.alive, side)
        return state
      }

      const counts = new Map<number, number>()
      for (const s of active) {
        const v = state.votes[s]!
        counts.set(v, (counts.get(v) ?? 0) + 1)
      }
      let topTarget = -1
      let topVotes = -1
      let tie = false
      for (const [t, c] of counts.entries()) {
        if (c > topVotes) {
          topVotes = c
          topTarget = t
          tie = false
        } else if (c === topVotes) {
          tie = true
        }
      }

      if (!tie && topTarget >= 0) {
        state.alive[topTarget] = false
        pushEvent(state, `ejected:${topTarget}:${topVotes}`)
      } else {
        pushEvent(state, 'vote_skip')
      }

      if (checkEndAfterAction(state)) return state

      state.phase = 'action'
      state.votes = Array<number | null>(state.alive.length).fill(null)
      state.meetingCooldown = 3
      state.killCooldown = 2
      for (const s of aliveSides(state.alive)) {
        state.positions[s] = 1
      }
      state.next = aliveSides(state.alive)[0]
      return state
    }

    const room = state.positions[side]

    if (move.kind === 'go') {
      if (!Number.isInteger(move.room) || !(ROOMS[room].adj as readonly number[]).includes(move.room)) {
        return refuse('Choose an adjacent room.')
      }
      state.positions[side] = move.room
      pushEvent(state, `moved:${side}:${move.room}`)
      advanceActionTurn(state, side)
      return state
    }

    if (move.kind === 'vent') {
      if (side !== state.impostor) return refuse('Only the saboteur can vent.')
      if (ROOMS[room].vent === null || move.room !== ROOMS[room].vent) {
        return refuse('No vent to that room.')
      }
      state.positions[side] = move.room
      pushEvent(state, `vented:${move.room}`)
      advanceActionTurn(state, side)
      return state
    }

    if (move.kind === 'task') {
      if (room === 1 || state.doneTasks[side].includes(room)) {
        return refuse('No task available in this room.')
      }
      state.doneTasks[side].push(room)
      if (side !== state.impostor) {
        state.tasksDone += 1
      }
      pushEvent(state, `task:${side}:${room}`)
      advanceActionTurn(state, side)
      return state
    }

    if (move.kind === 'sabotage') {
      if (side !== state.impostor) return refuse('Only the saboteur can sabotage.')
      if (state.sabotage !== null || room === 1) return refuse('Cannot sabotage right now.')
      state.sabotage = room
      state.sabotageTurns = SABOTAGE_LIMIT
      pushEvent(state, `sabotage:${room}`)
      advanceActionTurn(state, side)
      return state
    }

    if (move.kind === 'fix') {
      if (state.sabotage !== room) return refuse('No sabotage in this room.')
      state.sabotage = null
      state.sabotageTurns = 0
      pushEvent(state, `fixed:${side}:${room}`)
      advanceActionTurn(state, side)
      return state
    }

    if (move.kind === 'eliminate') {
      if (side !== state.impostor) return refuse('Only the saboteur can eliminate.')
      if (state.killCooldown > 0) return refuse('Wait for cooldown.')
      const target = move.target
      if (!Number.isInteger(target) || target === side || !state.alive[target] || state.positions[target] !== room) {
        return refuse('Target is not in this room.')
      }
      state.alive[target] = false
      state.killCooldown = KILL_COOLDOWN_TURNS
      if (!state.bodies.includes(room)) state.bodies.push(room)
      pushEvent(state, `eliminated:${target}:${room}`)
      advanceActionTurn(state, side)
      return state
    }

    if (move.kind === 'report') {
      const canReportBody = state.bodies.includes(room)
      const canCallEmergency = room === 1 && state.meetingCooldown === 0 && state.roundCount >= 2
      if (!canReportBody && !canCallEmergency) {
        return refuse('Nothing to report here.')
      }
      state.phase = 'meeting'
      state.bodies = []
      state.votes = Array<number | null>(state.alive.length).fill(null)
      pushEvent(state, canReportBody ? `report:${side}:${room}` : `meeting:${side}`)
      state.next = aliveSides(state.alive)[0]
      return state
    }

    return refuse('Invalid move.')
  },

  moves: legalMovesFor,

  scores: (state) => state.alive.map((a) => (a ? 1 : 0)),

  say(state, side) {
    if (state.phase === 'meeting') return 'Meeting in progress: vote now.'
    if (state.sabotage !== null) {
      return 'Fix the sabotage! {n} turns left.'.replace('{n}', String(state.sabotageTurns))
    }
    if (side === state.impostor) return 'Blend in and eliminate the crew.'
    return 'Finish tasks and find the saboteur.'
  },

  bot(state, side, _level, ctx) {
    const legal = legalMovesFor(state, side)
    if (legal.length === 0) return { kind: 'go', room: 1 }
    if (state.phase === 'meeting') {
      return legal[Math.floor(ctx.random() * legal.length)]
    }
    const fix = legal.find((m) => m.kind === 'fix')
    if (fix) return fix
    const report = legal.find((m) => m.kind === 'report')
    if (report && state.bodies.includes(state.positions[side])) return report
    if (side === state.impostor) {
      const elim = legal.find((m) => m.kind === 'eliminate')
      if (elim) return elim
    }
    const task = legal.find((m) => m.kind === 'task')
    if (task) return task
    return legal[Math.floor(ctx.random() * legal.length)]
  },

  view(state, side) {
    const myRole =
      side === null
        ? null
        : side === state.impostor
          ? 'impostor'
          : 'crew'
    const myRoom = side !== null ? state.positions[side] : null
    const camerasActive = side !== null && state.alive[side] && myRoom === 0
    const seeAll = state.winners !== null || side === null || camerasActive

    const positions = state.positions.map((r, s) => {
      if (seeAll) return r
      if (s === side || r === myRoom) return r
      return null
    })

    const bodies = seeAll
      ? state.bodies
      : state.bodies.filter((b) => b === myRoom)

    const publicLast =
      state.lastEvent.startsWith('vented:') || state.lastEvent.startsWith('moved:')
        ? ''
        : state.lastEvent

    return {
      myRole,
      impostor: state.winners !== null ? state.impostor : null,
      positions,
      alive: state.alive,
      myDoneRooms: side === null ? [] : state.doneTasks[side] ?? [],
      tasksDone: state.tasksDone,
      tasksGoal: state.tasksGoal,
      bodies,
      camerasActive,
      sabotage: state.sabotage,
      sabotageTurns: state.sabotageTurns,
      killCooldown: side === state.impostor ? state.killCooldown : 0,
      meetingCooldown: state.meetingCooldown,
      phase: state.phase,
      votes: state.votes,
      roundCount: state.roundCount,
      lastEvent: publicLast,
      eventLog: state.eventLog,
    }
  },

  result: (state) => (state.winners ? { winners: state.winners } : null),

  timeout(state, side, ctx) {
    if (state.winners !== null) return state
    const legal = legalMovesFor(state, side)
    if (legal.length === 0) return state
    const pick = legal[Math.floor(ctx.random() * legal.length)]
    if (state.phase === 'meeting' && pick.kind === 'vote') {
      state.votes[side] = pick.target
      const active = aliveSides(state.alive)
      if (active.every((s) => state.votes[s] !== null)) {
        state.phase = 'action'
        state.votes = Array<number | null>(state.alive.length).fill(null)
        state.meetingCooldown = 3
        state.killCooldown = 2
        pushEvent(state, 'vote_skip')
        for (const s of active) state.positions[s] = 1
        state.next = active[0]
      } else {
        state.next = nextAlive(state.alive, side)
      }
      return state
    }
    if (pick.kind === 'go') {
      state.positions[side] = pick.room
      pushEvent(state, `moved:${side}:${pick.room}`)
      advanceActionTurn(state, side)
    } else {
      advanceActionTurn(state, side)
    }
    return state
  },

  leave(state, side) {
    if (state.winners !== null) return state
    state.alive[side] = false
    pushEvent(state, `left:${side}`)
    if (checkEndAfterAction(state)) return state
    if (state.next === side) {
      state.next = nextAlive(state.alive, side)
    }
    return state
  },
})
