/**
 * The pure decisions of AgentAvatar: the states, the texts and the accessible name, the motion
 * choice, the announcement policy and the face as data (a grid of dot brightnesses and a head
 * pose, from the time that is passed in). It reads no DOM, no clock and no media query; the canvas,
 * the loop and the status region are dom's `AgentAvatarController`.
 */

export const AGENT_AVATAR_STATES = [
  'idle',
  'listening',
  'thinking',
  'working',
  'speaking',
  'done',
  'error',
  'asleep',
] as const

export type AgentAvatarState = (typeof AGENT_AVATAR_STATES)[number]

export type AgentAvatarMotion = 'auto' | 'full' | 'calm' | 'still'

export type AgentAvatarResolvedMotion = 'full' | 'calm' | 'still'

export interface AgentAvatarLook {
  /** Left (-1) to right (1). */
  x: number
  /** Up (-1) to down (1). */
  y: number
}

export interface AgentAvatarPartState {
  /** The state as given; one outside `AGENT_AVATAR_STATES` draws the face of `idle`. */
  state: string
  motion: AgentAvatarResolvedMotion
  decorative: boolean
}

export interface AgentAvatarLabels extends Record<AgentAvatarState, string> {
  /** The agent's name when `name` is not given. */
  name: string
}

export type AgentAvatarLabelOverrides = Partial<AgentAvatarLabels> &
  Readonly<Record<string, string | undefined>>

export const DEFAULT_AGENT_AVATAR_LABELS: AgentAvatarLabels = {
  name: 'Agent',
  idle: '{name} is idle',
  listening: '{name} is listening',
  thinking: '{name} is thinking',
  working: '{name} is working',
  speaking: '{name} is speaking',
  done: '{name} is done',
  error: '{name} had an error',
  asleep: '{name} is asleep',
}

/** The milliseconds a state must hold before it is announced. */
export const AGENT_AVATAR_ANNOUNCE_DELAY = 1000

/** The most a blink or a pulse repeats in a second (WCAG 2.3.1). */
export const AGENT_AVATAR_MAX_RATE_HZ = 2

/** The longest a frame may advance the animation, in seconds, after a stall. */
export const AGENT_AVATAR_MAX_FRAME_SECONDS = 0.1

export const AGENT_AVATAR_MAX_SPEED = 4

/** The time a `still` face is drawn at, in seconds. */
export const AGENT_AVATAR_STILL_TIME = 0.9

export const AGENT_AVATAR_COLUMNS = 15
export const AGENT_AVATAR_ROWS = 10

export function isAgentAvatarState(value: unknown): value is AgentAvatarState {
  return typeof value === 'string' && (AGENT_AVATAR_STATES as readonly string[]).includes(value)
}

/** The state whose face is drawn: `state` when it is one of the eight, else `idle`. */
export function getAgentAvatarFaceState(state: string): AgentAvatarState {
  return isAgentAvatarState(state) ? state : 'idle'
}

/** `labels` over the English defaults; an `undefined` override is ignored, `''` is kept. */
export function getAgentAvatarLabels(
  labels: AgentAvatarLabelOverrides | undefined,
): Record<string, string> {
  const result: Record<string, string> = { ...DEFAULT_AGENT_AVATAR_LABELS }
  if (labels) {
    for (const key of Object.keys(labels)) {
      const value = labels[key]
      if (value !== undefined) {
        result[key] = value
      }
    }
  }
  return result
}

/** Whether `labels` has a text for `state`: a state outside the eight needs one. */
export function hasAgentAvatarLabel(state: string, labels: AgentAvatarLabelOverrides | undefined) {
  return isAgentAvatarState(state) || labels?.[state] !== undefined
}

/**
 * The accessible name: the state's text with `{name}` replaced by `name`, or by the `name` label
 * (`Agent`) when `name` is empty. A state with no text is the name and the state.
 */
export function getAgentAvatarName(options: {
  state: string
  name: string | undefined
  labels: AgentAvatarLabelOverrides | undefined
}) {
  const labels = getAgentAvatarLabels(options.labels)
  const agent = options.name === undefined || options.name === '' ? labels.name : options.name
  const template = labels[options.state] ?? '{name}, ' + options.state
  return template.split('{name}').join(agent)
}

/** The speed a prop gives: finite and at least 0, at most `AGENT_AVATAR_MAX_SPEED`; `1` when not a number. */
export function resolveAgentAvatarSpeed(speed: number | undefined) {
  if (speed === undefined || Number.isNaN(speed)) {
    return 1
  }
  return Math.min(AGENT_AVATAR_MAX_SPEED, Math.max(0, speed))
}

/**
 * The motion in use: `auto` is `calm` while the person prefers reduced motion and `full` otherwise;
 * a speed of `0` is `still` whatever `motion` says.
 */
export function resolveAgentAvatarMotion(options: {
  motion: AgentAvatarMotion | undefined
  reducedMotion: boolean
  speed: number | undefined
}): AgentAvatarResolvedMotion {
  if (resolveAgentAvatarSpeed(options.speed) === 0) {
    return 'still'
  }
  const motion = options.motion ?? 'auto'
  if (motion === 'auto') {
    return options.reducedMotion ? 'calm' : 'full'
  }
  return motion
}

/** The look clamped to -1 to 1 on each axis. */
export function resolveAgentAvatarLook(
  look: Partial<AgentAvatarLook> | undefined,
): AgentAvatarLook {
  const clampAxis = (value: number | undefined) =>
    value === undefined || Number.isNaN(value) ? 0 : Math.min(1, Math.max(-1, value))
  return { x: clampAxis(look?.x), y: clampAxis(look?.y) }
}

/** `seed` clamped to 0 to 1, `fallback` when it is not a number. */
export function resolveAgentAvatarSeed(seed: number | undefined, fallback: number) {
  return seed === undefined || Number.isNaN(seed) ? fallback : Math.min(1, Math.max(0, seed))
}

/** A seed from 0 to 1 for the n-th instance made, so a row of avatars does not blink together. */
export function getAgentAvatarSeed(index: number) {
  return hash01(0.5, index * 7 + 3)
}

export interface AgentAvatarAnnouncer {
  /** The state seen last. */
  state: string
  /** The state the listener knows: the first one, or the last one announced. */
  known: string
  /** Whether `known` was spoken. */
  spoken: boolean
  /** A state waiting for its time to hold. */
  pending: { state: string; at: number } | null
}

export function createAgentAvatarAnnouncer(state: string): AgentAvatarAnnouncer {
  return { state, known: state, spoken: false, pending: null }
}

export interface AgentAvatarAnnouncerStep {
  announcer: AgentAvatarAnnouncer
  /** The state to say now, or `null`. */
  say: string | null
  /** The time to step again at, or `null` when nothing waits. */
  wakeAt: number | null
}

const IMMEDIATE_STATES = new Set<string>(['done', 'error'])
const QUIET_STATES = new Set<string>(['idle', 'asleep'])

/**
 * The announcement policy. The first state is never said. A state that holds for `delay`
 * milliseconds is said; `done` and `error` report a result and are said at once. A state that is
 * already the one the listener knows is not said again, so a change and its undo inside the delay
 * say nothing; `idle` and `asleep` are said only after a state that was said. `announce` false
 * says nothing and forgets what was said. Call it on each change of the state, of `announce` or
 * `delay`, and at `wakeAt`.
 */
export function stepAgentAvatarAnnouncer(
  announcer: AgentAvatarAnnouncer,
  input: { state: string; now: number; announce: boolean; delay: number },
): AgentAvatarAnnouncerStep {
  let { state, known, spoken, pending } = announcer
  const { now, delay } = input
  if (!input.announce) {
    return {
      announcer: { state: input.state, known: input.state, spoken: false, pending: null },
      say: null,
      wakeAt: null,
    }
  }
  if (input.state !== state) {
    state = input.state
    pending = { state, at: now + (IMMEDIATE_STATES.has(state) ? 0 : Math.max(0, delay)) }
  }
  let say: string | null = null
  if (pending && now >= pending.at) {
    const next = pending.state
    pending = null
    if (next !== known) {
      const quiet = QUIET_STATES.has(next) && !spoken
      known = next
      spoken = !quiet
      say = quiet ? null : next
    }
  }
  return {
    announcer: { state, known, spoken, pending },
    say,
    wakeAt: pending ? pending.at : null,
  }
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

function hash01(seed: number, n: number) {
  let h = Math.imul(Math.floor(clamp(seed, 0, 1) * 4294967295) ^ 0x9e3779b9, 0x85ebca6b)
  h = Math.imul(h ^ Math.imul(n + 1, 0xc2b2ae35), 0x27d4eb2f)
  h ^= h >>> 15
  h = Math.imul(h, 0x2c1b3c6d)
  h ^= h >>> 12
  return (h >>> 0) / 4294967296
}

/** The seeded random numbers the face draws on: the same seed gives the same list. */
export function createAgentAvatarRandom(seed: number) {
  let n = 0
  return () => hash01(seed, n++)
}

const cap = (hz: number) => Math.min(hz, AGENT_AVATAR_MAX_RATE_HZ)
const TAU = Math.PI * 2
const wave = (time: number, hz: number, phase = 0) => Math.sin(TAU * (cap(hz) * time + phase))
const unit = (time: number, hz: number, phase = 0) => 0.5 + 0.5 * wave(time, hz, phase)

export interface AgentAvatarFrameInput {
  /** Seconds on the loop's clock. */
  time: number
  /** Seconds since the state began. */
  elapsed: number
  /** 0 to 1: moves the blinks and the phases. */
  seed: number
  look: AgentAvatarLook
  motion: AgentAvatarResolvedMotion
}

export interface AgentAvatarPose {
  /** Across the box, as a fraction of its side. */
  x: number
  /** Down the box, as a fraction of its side. */
  y: number
  /** Radians, clockwise. */
  rotate: number
  scale: number
}

export const AGENT_AVATAR_REST_POSE: AgentAvatarPose = { x: 0, y: 0, rotate: 0, scale: 1 }

function settle(input: AgentAvatarFrameInput) {
  if (input.motion === 'still') {
    return { time: AGENT_AVATAR_STILL_TIME, calm: false }
  }
  const calm = input.motion === 'calm'
  return { time: input.time * (calm ? 0.5 : 1), calm }
}

function blink(time: number, seed: number) {
  const period = 3.4 + 1.2 * hash01(seed, 0)
  const first = 1 + hash01(seed, 1) * period
  if (time < first) {
    return 0
  }
  const local = (time - first) % period
  const length = 0.18
  return local < length ? Math.sin((Math.PI * local) / length) : 0
}

type Cells = number[]

function blank(): Cells {
  return Array.from({ length: AGENT_AVATAR_COLUMNS * AGENT_AVATAR_ROWS }, () => 0)
}

function cover(cells: Cells, level: number, coverage: (x: number, y: number) => number) {
  for (let row = 0; row < AGENT_AVATAR_ROWS; row++) {
    for (let column = 0; column < AGENT_AVATAR_COLUMNS; column++) {
      const value = clamp(coverage(column + 0.5, row + 0.5), 0, 1) * level
      const at = row * AGENT_AVATAR_COLUMNS + column
      if (value > cells[at]!) {
        cells[at] = value
      }
    }
  }
}

function box(cells: Cells, cx: number, cy: number, hw: number, hh: number, level = 1) {
  cover(cells, level, (x, y) => 0.5 - Math.max(Math.abs(x - cx) - hw, Math.abs(y - cy) - hh))
}

function oval(cells: Cells, cx: number, cy: number, rx: number, ry: number, level = 1) {
  const reach = Math.max(rx, ry)
  cover(cells, level, (x, y) => {
    const d = Math.hypot((x - cx) / rx, (y - cy) / ry)
    return 0.5 + (1 - d) * reach
  })
}

function stroke(cells: Cells, points: [number, number][], half: number, level = 1) {
  cover(cells, level, (x, y) => {
    let nearest = Infinity
    for (let i = 0; i < points.length - 1; i++) {
      const [ax, ay] = points[i]!
      const [bx, by] = points[i + 1]!
      const dx = bx - ax
      const dy = by - ay
      const along = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1)
      nearest = Math.min(nearest, Math.hypot(x - (ax + along * dx), y - (ay + along * dy)))
    }
    return 0.5 + half - nearest
  })
}

const CENTER = AGENT_AVATAR_COLUMNS / 2
const LEFT_EYE = CENTER - 3
const RIGHT_EYE = CENTER + 3

function eyes(
  cells: Cells,
  open: { hw: number; hh: number; y: number },
  shift: { x: number; y: number },
  right = open.hh,
) {
  box(cells, LEFT_EYE + shift.x, open.y + shift.y, open.hw, open.hh)
  box(cells, RIGHT_EYE + shift.x, open.y + shift.y, open.hw, right)
}

function gaze(input: AgentAvatarFrameInput, time: number, calm: boolean, wander: number) {
  const roam = calm ? 0 : wander * wave(time, 0.12, hash01(input.seed, 2))
  return { x: input.look.x * 1.2 + roam, y: input.look.y * 0.8 }
}

/**
 * The face of `state` as one brightness, 0 to 1, per dot of a `AGENT_AVATAR_COLUMNS` by
 * `AGENT_AVATAR_ROWS` grid, row by row. Each state differs in shape, not only in brightness
 * (WCAG 1.4.1), and no dot repeats faster than `AGENT_AVATAR_MAX_RATE_HZ`. `calm` runs at half
 * speed with no roaming gaze; `still` is one frame for the state.
 */
export function getAgentAvatarFrame(state: string, input: AgentAvatarFrameInput): number[] {
  const { time, calm } = settle(input)
  const cells = blank()
  const face = getAgentAvatarFaceState(state)
  const closed = blink(time, input.seed)
  const shared = { hw: 1, hh: 1.4 * (1 - 0.9 * closed) + 0.1, y: 3.5 }
  switch (face) {
    case 'idle': {
      eyes(cells, shared, gaze(input, time, calm, 0.9))
      box(cells, CENTER, 7.5, 1.5, 0.35)
      break
    }
    case 'listening': {
      eyes(
        cells,
        { hw: 1.25, hh: 1.7 * (1 - 0.9 * closed) + 0.1, y: 3.3 },
        gaze(input, time, calm, 0.5),
      )
      const lift = calm ? 0.6 : 1.4
      for (let i = 0; i < 5; i++) {
        const height = 0.45 + lift * unit(time, 0.9 + 0.1 * i, hash01(input.seed, 10 + i))
        box(cells, CENTER - 2 + i, 10 - height, 0.4, height)
      }
      break
    }
    case 'thinking': {
      const scan = calm ? 0 : 1 * wave(time, 0.3, hash01(input.seed, 3))
      eyes(cells, shared, { x: scan + input.look.x * 1.2, y: input.look.y * 0.8 - 0.3 }, 0.5)
      const beat = Math.floor((time / 1.4) * 3) % 3
      for (let i = 0; i < 3; i++) {
        box(cells, CENTER - 2 + i * 2, 7.5, 0.5, 0.5, i === beat ? 1 : 0.3)
      }
      break
    }
    case 'working': {
      eyes(cells, { hw: 1.25, hh: 0.8, y: 4.4 }, { x: input.look.x * 1.2, y: input.look.y * 0.5 })
      box(cells, CENTER, 7.9, 5.5, 0.45, 0.22)
      const fill = 1.5 + 9.5 * ((time / 2.4) % 1)
      box(cells, 2 + fill / 2, 7.9, fill / 2, 0.45)
      break
    }
    case 'speaking': {
      eyes(cells, shared, gaze(input, time, calm, 0.4))
      const gain = calm ? 0.55 : 1
      const open = clamp(unit(time, 1.5) * (0.6 + 0.4 * unit(time, 0.7, 0.25)) + 0.1, 0, 1)
      oval(cells, CENTER, 7.6, 2.2, 0.35 + 1.1 * open * gain)
      break
    }
    case 'done': {
      for (const x of [LEFT_EYE, RIGHT_EYE]) {
        stroke(
          cells,
          [
            [x - 1.3, 4.5],
            [x, 2.9],
            [x + 1.3, 4.5],
          ],
          0.4,
        )
      }
      stroke(
        cells,
        [
          [CENTER - 3, 6.4],
          [CENTER - 1.6, 7.9],
          [CENTER + 1.6, 7.9],
          [CENTER + 3, 6.4],
        ],
        0.45,
      )
      break
    }
    case 'error': {
      for (const x of [LEFT_EYE, RIGHT_EYE]) {
        stroke(
          cells,
          [
            [x - 1.2, 2.3],
            [x + 1.2, 4.7],
          ],
          0.4,
        )
        stroke(
          cells,
          [
            [x + 1.2, 2.3],
            [x - 1.2, 4.7],
          ],
          0.4,
        )
      }
      box(cells, CENTER, 8, 3, 0.35)
      const pulse = 0.65 + 0.35 * unit(time, 1.2)
      for (let i = 0; i < cells.length; i++) {
        cells[i] = cells[i]! * pulse
      }
      break
    }
    case 'asleep': {
      eyes(cells, { hw: 1.3, hh: 0.2, y: 4.6 }, { x: 0, y: 0 })
      const breath = 0.6 + 0.3 * unit(time, 0.25)
      for (let i = 0; i < cells.length; i++) {
        cells[i] = cells[i]! * breath
      }
      break
    }
  }
  return cells
}

/** The head's pose: the nod, bob, tilt, hop or shake of the state; at rest in `calm` and `still`. */
export function getAgentAvatarPose(state: string, input: AgentAvatarFrameInput): AgentAvatarPose {
  if (input.motion !== 'full') {
    return { ...AGENT_AVATAR_REST_POSE }
  }
  const { time, elapsed } = input
  const pose = { ...AGENT_AVATAR_REST_POSE }
  switch (getAgentAvatarFaceState(state)) {
    case 'idle':
      pose.x = 0.006 * wave(time, 0.15, hash01(input.seed, 4))
      break
    case 'listening':
      pose.y = 0.012 * wave(time, 0.8)
      break
    case 'thinking':
      pose.rotate = 0.06 * wave(time, 0.25)
      break
    case 'working':
      pose.y = 0.012 * wave(time, 1.4)
      break
    case 'speaking':
      pose.y = 0.01 * wave(time, 1.5)
      break
    case 'done':
      pose.y = elapsed < 0.5 ? -0.07 * Math.sin((Math.PI * elapsed) / 0.5) : 0
      break
    case 'error':
      pose.x = elapsed < 0.8 ? 0.03 * Math.sin(TAU * 3 * elapsed) * Math.exp(-4 * elapsed) : 0
      break
    case 'asleep':
      pose.scale = 1 + 0.012 * wave(time, 0.25)
      break
  }
  return pose
}
