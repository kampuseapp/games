import { defineGuide } from '@kampuse/games-kit/guide'
import rules, { type State } from './rules'

function makeState(over: Partial<State> = {}): State {
  return {
    impostor: 2,
    positions: [1, 1, 1],
    alive: [true, true, true],
    doneTasks: [[], [], []],
    tasksDone: 0,
    tasksGoal: 5,
    bodies: [],
    sabotage: null,
    sabotageTurns: 0,
    killCooldown: 0,
    meetingCooldown: 2,
    phase: 'action',
    votes: [null, null, null],
    next: 0,
    roundCount: 2,
    lastEvent: 'start',
    eventLog: [],
    winners: null,
    ...over,
  }
}

export default defineGuide(rules, [
  {
    state: makeState({ positions: [1, 2, 3], roundCount: 0 }),
    play: [{ tap: '[data-room="0"]' }],
  },
  {
    state: makeState({ positions: [0, 3, 4], roundCount: 1 }),
    play: [
      { tap: '[data-action="task"]' },
      { tap: '[data-mini="1"]' },
      { tap: '[data-mini="2"]' },
      { tap: '[data-mini="3"]' },
    ],
  },
  {
    state: makeState({ positions: [1, 1, 1], phase: 'meeting', roundCount: 3 }),
    play: [{ tap: '[data-vote="2"]' }],
  },
])
