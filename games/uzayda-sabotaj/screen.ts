import { connect, type Turn } from '@kampuse/games-kit'
import { ROOMS, type View } from './rules'

const ROOM_CENTERS: [number, number][] = [
  [24, 16], // 0: Köprü
  [76, 16], // 1: Kafeterya
  [24, 50], // 2: Revir
  [76, 50], // 3: Lab
  [24, 84], // 4: Kargo
  [76, 84], // 5: Reaktör
]

const CORRIDORS: [number, number][] = [
  [0, 1], [0, 2], [1, 2], [1, 3], [1, 4], [2, 5], [3, 4], [3, 5],
]

const VENTS: [number, number][] = [
  [0, 5], [2, 4],
]

const SVG_NS = 'http://www.w3.org/2000/svg'

const kampuse = await connect<View>()

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string) => {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text !== undefined) node.textContent = text
  return node
}

const app = document.getElementById('app')!
const board = el('div', 'ship-board k-card')

const topRow = el('div', 'top-row')
const roleBadge = el('span', 'k-chip role-badge')
const taskWrap = el('div', 'task-wrap')
const taskHead = el('div', 'task-head')
const taskLabel = el('span', undefined, kampuse.t('Tasks'))
const taskNum = el('span', 'k-num', '0 / 5')
taskHead.append(taskLabel, taskNum)
const taskBar = el('div', 'task-bar')
const taskFill = el('div', 'task-fill')
taskBar.append(taskFill)
taskWrap.append(taskHead, taskBar)
topRow.append(roleBadge, taskWrap)

const alertBanner = el('div', 'alert-banner')
alertBanner.hidden = true

const shipLog = el('div', 'ship-log')

const mapWrap = el('div', 'map-wrap')
const corridorsEl = document.createElementNS(SVG_NS, 'svg')
corridorsEl.setAttribute('class', 'corridors')
corridorsEl.setAttribute('viewBox', '0 0 100 100')
corridorsEl.setAttribute('preserveAspectRatio', 'none')
const mapEl = el('div', 'map')
mapWrap.append(corridorsEl, mapEl)

const actionsEl = el('div', 'actions')
const meetingEl = el('div', 'meeting k-card')
meetingEl.hidden = true

const miniModal = el('div', 'mini-modal')
miniModal.hidden = true
const miniCard = el('div', 'mini-card k-card')
const miniTitle = el('div', 'k-title mini-title', `🛠️ ${kampuse.t('System Calibration')}`)
const miniSub = el('div', 'mini-sub', kampuse.t('Tap 1 → 2 → 3 in order'))
const miniGrid = el('div', 'mini-grid')
miniCard.append(miniTitle, miniSub, miniGrid)
miniModal.append(miniCard)
miniModal.addEventListener('click', (e) => {
  if (e.target === miniModal) miniModal.hidden = true
})

board.append(topRow, alertBanner, shipLog, mapWrap, actionsEl, meetingEl)
app.replaceChildren(board, miniModal)

function roomName(id: number): string {
  const r = ROOMS[id]
  return r ? (kampuse.lang === 'en' ? r.en : r.tr) : ''
}

function formatEvent(ev: string): string {
  const parts = ev.split(':')
  const kind = parts[0]
  const name = (s: string) => kampuse.players[Number(s)]?.name ?? ''
  if (kind === 'moved') return `${name(parts[1])} → ${roomName(Number(parts[2]))}`
  if (kind === 'task') return `${name(parts[1])} · ${roomName(Number(parts[2]))} ✓`
  if (kind === 'sabotage') return `⚡ ${roomName(Number(parts[1]))}`
  if (kind === 'fixed') return `🔧 ${name(parts[1])} · ${roomName(Number(parts[2]))}`
  if (kind === 'eliminated') return `💀 ${roomName(Number(parts[2]))}`
  if (kind === 'report') return `📢 ${name(parts[1])} · ${roomName(Number(parts[2]))}`
  if (kind === 'meeting') return `🚨 ${name(parts[1])}`
  if (kind === 'ejected') return `👋 ${name(parts[1])} (${parts[2]})`
  if (kind === 'vote_skip') return `⏭️ ${kampuse.t('Skip Vote')}`
  return ''
}

function openMiniTask(roomId: number) {
  if (roomId === 2 || roomId === 3) {
    miniTitle.textContent = `🧬 ${kampuse.t('Bio-Scan')}`
    miniSub.textContent = kampuse.t('Match the glowing DNA')
    const icons = ['🔬', '🧬', '💊'].sort(() => Math.random() - 0.5)
    const buttons: HTMLButtonElement[] = []
    for (const ic of icons) {
      const b = el('button', 'k-btn mini-btn', ic)
      b.type = 'button'
      b.addEventListener('click', () => {
        if (ic === '🧬') {
          b.classList.add('done')
          miniModal.hidden = true
          kampuse.sound('good')
          kampuse.move({ kind: 'task' })
        } else {
          kampuse.sound('bad')
        }
      })
      buttons.push(b)
    }
    miniGrid.replaceChildren(...buttons)
    miniModal.hidden = false
    return
  }

  if (roomId === 4) {
    miniTitle.textContent = `🔌 ${kampuse.t('Power Switches')}`
    miniSub.textContent = kampuse.t('Flip all switches ON')
    let remaining = 3
    const buttons: HTMLButtonElement[] = []
    for (let i = 0; i < 3; i++) {
      const b = el('button', 'k-btn mini-btn', kampuse.t('OFF'))
      b.type = 'button'
      b.addEventListener('click', () => {
        if (b.classList.contains('done')) return
        b.classList.add('done')
        b.textContent = kampuse.t('ON')
        kampuse.sound('tap')
        remaining--
        if (remaining === 0) {
          miniModal.hidden = true
          kampuse.sound('good')
          kampuse.move({ kind: 'task' })
        }
      })
      buttons.push(b)
    }
    miniGrid.replaceChildren(...buttons)
    miniModal.hidden = false
    return
  }

  miniTitle.textContent = `🛠️ ${kampuse.t('System Calibration')}`
  miniSub.textContent = kampuse.t('Tap 1 → 2 → 3 in order')
  const nums = [1, 2, 3].sort(() => Math.random() - 0.5)
  let nextNum = 1
  const buttons: HTMLButtonElement[] = []
  for (const n of nums) {
    const b = el('button', 'k-btn mini-btn', String(n))
    b.type = 'button'
    b.dataset.mini = String(n)
    b.addEventListener('click', () => {
      if (n !== nextNum) {
        nextNum = 1
        kampuse.sound('bad')
        for (const x of buttons) x.classList.remove('done')
        return
      }
      kampuse.sound('tap')
      b.classList.add('done')
      nextNum++
      if (nextNum > 3) {
        miniModal.hidden = true
        kampuse.sound('good')
        kampuse.move({ kind: 'task' })
      }
    })
    buttons.push(b)
  }
  miniGrid.replaceChildren(...buttons)
  miniModal.hidden = false
}

function drawCorridors(myRoom: number, adjSet: Set<number>, isImpostor: boolean) {
  const nodes: SVGLineElement[] = []
  for (const [a, b] of CORRIDORS) {
    const [x1, y1] = ROOM_CENTERS[a]
    const [x2, y2] = ROOM_CENTERS[b]
    const active = myRoom >= 0 && ((a === myRoom && adjSet.has(b)) || (b === myRoom && adjSet.has(a)))
    const line = document.createElementNS(SVG_NS, 'line')
    line.setAttribute('x1', String(x1))
    line.setAttribute('y1', String(y1))
    line.setAttribute('x2', String(x2))
    line.setAttribute('y2', String(y2))
    line.setAttribute('class', active ? 'corridor active' : 'corridor')
    nodes.push(line)
  }
  if (isImpostor) {
    for (const [a, b] of VENTS) {
      const [x1, y1] = ROOM_CENTERS[a]
      const [x2, y2] = ROOM_CENTERS[b]
      const line = document.createElementNS(SVG_NS, 'line')
      line.setAttribute('x1', String(x1))
      line.setAttribute('y1', String(y1))
      line.setAttribute('x2', String(x2))
      line.setAttribute('y2', String(y2))
      line.setAttribute('class', 'vent-line')
      nodes.push(line)
    }
  }
  corridorsEl.replaceChildren(...nodes)
}

function makeActionBtn(
  label: string,
  kindClass: string,
  disabled: boolean,
  action: string,
  onClick: () => void,
) {
  const btn = el('button', `k-btn k-btn-small act-btn ${kindClass}`, label)
  btn.type = 'button'
  btn.disabled = disabled
  btn.dataset.action = action
  btn.addEventListener('click', onClick)
  return btn
}

function draw(turn: Turn<View> | null) {
  if (!turn) return
  const v = turn.view
  const mine = kampuse.myTurn && !turn.over
  const mySide = kampuse.me.side

  if (v.myRole === 'impostor') {
    roleBadge.className = 'k-chip role-badge impostor'
    roleBadge.textContent = `🕵️ ${kampuse.t('Saboteur')}`
  } else if (v.myRole === 'crew') {
    roleBadge.className = 'k-chip role-badge crew'
    roleBadge.textContent = `🧑‍🚀 ${kampuse.t('Crewmate')}`
  } else {
    roleBadge.className = 'k-chip role-badge'
    roleBadge.textContent = `👀 ${kampuse.t('Watching')}`
  }

  taskNum.textContent = `${v.tasksDone} / ${v.tasksGoal}`
  taskFill.style.width = `${Math.min(100, Math.round((v.tasksDone / Math.max(1, v.tasksGoal)) * 100))}%`

  if (v.sabotage !== null && !turn.over) {
    alertBanner.hidden = false
    alertBanner.textContent = `⚠️ ${kampuse.t('{room} sabotaged! ({turns} turns left)', {
      room: roomName(v.sabotage),
      turns: v.sabotageTurns,
    })}`
  } else if (v.camerasActive && !turn.over) {
    alertBanner.hidden = false
    alertBanner.textContent = `📹 ${kampuse.t('Cameras active')}`
  } else {
    alertBanner.hidden = true
  }

  const logChips = v.eventLog
    .slice(-3)
    .map(formatEvent)
    .filter(Boolean)
    .map((txt) => el('span', 'log-chip', txt))
  shipLog.replaceChildren(...logChips)

  const myRoom = kampuse.watching ? -1 : v.positions[mySide] ?? -1
  const adjSet = myRoom >= 0 ? new Set<number>(ROOMS[myRoom].adj) : new Set<number>()
  drawCorridors(myRoom, adjSet, v.myRole === 'impostor')

  const roomButtons: HTMLButtonElement[] = []
  for (const r of ROOMS) {
    const btn = el('button', 'room')
    btn.type = 'button'
    btn.dataset.room = String(r.id)
    const isHere = r.id === myRoom
    const canGo = mine && v.phase === 'action' && adjSet.has(r.id)
    const isSab = v.sabotage === r.id
    const hasBody = v.bodies.includes(r.id)
    const taskDoneHere = r.id === 1 || v.myDoneRooms.includes(r.id)
    const inFog = !kampuse.watching && !turn.over && v.phase === 'action' && !v.camerasActive && !isHere

    btn.className = `room${isHere ? ' here' : ''}${canGo ? ' adj' : ''}${isSab ? ' sabotaged' : ''}${inFog ? ' fog' : ''}`
    btn.disabled = !canGo

    const head = el('div', 'room-head')
    const title = el('span', 'room-name', `${r.icon} ${roomName(r.id)}`)
    const tagsText = [hasBody ? '💀' : '', isSab ? '🔥' : '', !kampuse.watching && !taskDoneHere ? '🛠️' : '']
      .filter(Boolean)
      .join('')
    const tags = el('span', 'room-tags', tagsText)
    head.append(title, tags)

    const playersRow = el('div', 'room-players')
    for (const p of kampuse.players) {
      if (v.positions[p.side] !== r.id) continue
      const isNow = !turn.over && turn.turn.includes(p.side)
      const dead = !v.alive[p.side]
      const chip = el('span', `p-chip${isNow ? ' now' : ''}${dead ? ' dead' : ''}`)
      chip.dataset.side = String(p.side)
      const dot = el('span', 'p-dot')
      dot.dataset.side = String(p.side)
      const mark = el('span', 'k-mark p-mark')
      mark.dataset.side = String(p.side)
      dot.append(mark)
      const pName = el('span', 'p-name', p.name)
      chip.append(dot, pName)
      playersRow.append(chip)
    }

    btn.append(head, playersRow)
    if (canGo) {
      btn.addEventListener('click', () => {
        kampuse.sound('tap')
        kampuse.move({ kind: 'go', room: r.id })
      })
    }
    roomButtons.push(btn)
  }
  mapEl.replaceChildren(...roomButtons)

  if (v.phase === 'meeting' && !turn.over) {
    actionsEl.hidden = true
    actionsEl.replaceChildren()
    meetingEl.hidden = false

    const mTitle = el('div', 'k-title meeting-title', `🚨 ${kampuse.t('Emergency Meeting — Vote')}`)
    const voteList = el('div', 'vote-list')
    for (const p of kampuse.players) {
      const alive = v.alive[p.side]
      const hasVoted = v.votes[p.side] !== null
      const canVote = mine && alive && p.side !== mySide && v.votes[mySide] === null

      const row = el('div', 'vote-row')
      const who = el('div', 'vote-who')
      const dot = el('span', 'p-dot')
      dot.dataset.side = String(p.side)
      const mark = el('span', 'k-mark p-mark')
      mark.dataset.side = String(p.side)
      dot.append(mark)
      const statusSuffix = !alive ? ` (${kampuse.t('Eliminated')})` : hasVoted ? ` · ✓ ${kampuse.t('Voted')}` : ''
      const label = el('span', undefined, `${p.name}${statusSuffix}`)
      who.append(dot, label)
      row.append(who)

      if (canVote) {
        const vBtn = el('button', 'k-btn k-btn-honey k-btn-small vote-btn', kampuse.t('Vote'))
        vBtn.type = 'button'
        vBtn.dataset.vote = String(p.side)
        vBtn.addEventListener('click', () => {
          kampuse.sound('tap')
          kampuse.move({ kind: 'vote', target: p.side })
        })
        row.append(vBtn)
      }
      voteList.append(row)
    }

    const meetingChildren: HTMLElement[] = [mTitle, voteList]
    if (mine && v.votes[mySide] === null) {
      const skipBtn = el('button', 'k-btn k-btn-small act-btn warn', kampuse.t('Skip Vote'))
      skipBtn.type = 'button'
      skipBtn.dataset.vote = '-1'
      skipBtn.addEventListener('click', () => {
        kampuse.sound('tap')
        kampuse.move({ kind: 'vote', target: -1 })
      })
      meetingChildren.push(skipBtn)
    }
    meetingEl.replaceChildren(...meetingChildren)
  } else {
    meetingEl.hidden = true
    meetingEl.replaceChildren()
    actionsEl.hidden = false

    const actionButtons: HTMLButtonElement[] = []
    if (!kampuse.watching && !turn.over) {
      const canTask = mine && myRoom !== 1 && !v.myDoneRooms.includes(myRoom)
      actionButtons.push(
        makeActionBtn(
          v.myRole === 'impostor' ? `🎭 ${kampuse.t('Fake Task')}` : `🛠️ ${kampuse.t('Do Task')}`,
          canTask ? 'k-btn-honey good' : 'good',
          !canTask,
          'task',
          () => {
            if (v.myRole === 'impostor') {
              kampuse.sound('tap')
              kampuse.move({ kind: 'task' })
            } else {
              openMiniTask(myRoom)
            }
          },
        ),
      )

      if (v.sabotage === myRoom) {
        actionButtons.push(
          makeActionBtn(`🔧 ${kampuse.t('Fix Sabotage')}`, 'k-btn-honey warn', !mine, 'fix', () => {
            kampuse.sound('good')
            kampuse.move({ kind: 'fix' })
          }),
        )
      }

      if (v.myRole === 'impostor') {
        const canSab = mine && v.sabotage === null && myRoom !== 1
        actionButtons.push(
          makeActionBtn(`⚡ ${kampuse.t('Sabotage')}`, 'danger', !canSab, 'sabotage', () => {
            kampuse.sound('bad')
            kampuse.move({ kind: 'sabotage' })
          }),
        )

        const ventTarget = myRoom >= 0 ? ROOMS[myRoom].vent : null
        if (ventTarget !== null) {
          actionButtons.push(
            makeActionBtn(
              `🕳️ ${kampuse.t('Vent: {room}', { room: roomName(ventTarget) })}`,
              'vent',
              !mine,
              'vent',
              () => {
                kampuse.sound('tap')
                kampuse.move({ kind: 'vent', room: ventTarget })
              },
            ),
          )
        }

        const targets = kampuse.players.filter(
          (p) => p.side !== mySide && v.alive[p.side] && v.positions[p.side] === myRoom,
        )
        for (const t of targets) {
          const cd = v.killCooldown
          const label = cd > 0
            ? `🗡️ ${kampuse.t('Eliminate: {name}', { name: t.name })} (${cd})`
            : `🗡️ ${kampuse.t('Eliminate: {name}', { name: t.name })}`
          actionButtons.push(
            makeActionBtn(
              label,
              'danger',
              !mine || cd > 0,
              'eliminate',
              () => {
                kampuse.sound('bad')
                kampuse.move({ kind: 'eliminate', target: t.side })
              },
            ),
          )
        }
      }

      const canReport =
        mine && (v.bodies.includes(myRoom) || (myRoom === 1 && v.meetingCooldown === 0 && v.roundCount >= 2))
      actionButtons.push(
        makeActionBtn(
          `📢 ${kampuse.t('Report / Meeting')}`,
          canReport ? 'k-btn-honey warn' : 'warn',
          !canReport,
          'report',
          () => {
            kampuse.sound('pop')
            kampuse.move({ kind: 'report' })
          },
        ),
      )
    }
    actionsEl.replaceChildren(...actionButtons)
  }
}

kampuse.on('view', draw)
kampuse.on('players', () => draw(kampuse.last))
kampuse.on('refused', () => {
  board.classList.remove('k-shake')
  void board.offsetWidth
  board.classList.add('k-shake')
  kampuse.buzz()
})
