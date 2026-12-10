import { describe, expect, it } from 'vitest'
import {
  AGENT_AVATAR_COLUMNS,
  AGENT_AVATAR_MAX_RATE_HZ,
  AGENT_AVATAR_REST_POSE,
  AGENT_AVATAR_ROWS,
  AGENT_AVATAR_STATES,
  AGENT_AVATAR_STILL_TIME,
  DEFAULT_AGENT_AVATAR_LABELS,
  createAgentAvatarAnnouncer,
  createAgentAvatarRandom,
  getAgentAvatarFaceState,
  getAgentAvatarFrame,
  getAgentAvatarLabels,
  getAgentAvatarName,
  getAgentAvatarPose,
  getAgentAvatarSeed,
  hasAgentAvatarLabel,
  isAgentAvatarState,
  resolveAgentAvatarLook,
  resolveAgentAvatarMotion,
  resolveAgentAvatarSeed,
  resolveAgentAvatarSpeed,
  stepAgentAvatarAnnouncer,
} from '../src/agent-avatar'
import type { AgentAvatarAnnouncer, AgentAvatarFrameInput } from '../src/agent-avatar'

const base: AgentAvatarFrameInput = {
  time: 0,
  elapsed: 0,
  seed: 0.5,
  look: { x: 0, y: 0 },
  motion: 'full',
}

const frame = (state: string, input: Partial<AgentAvatarFrameInput> = {}) =>
  getAgentAvatarFrame(state, { ...base, ...input })

const difference = (a: number[], b: number[]) =>
  a.reduce((sum, v, i) => sum + Math.abs(v - b[i]!), 0)

describe('agent avatar states', () => {
  it('lists the eight states', () => {
    expect([...AGENT_AVATAR_STATES]).toEqual([
      'idle',
      'listening',
      'thinking',
      'working',
      'speaking',
      'done',
      'error',
      'asleep',
    ])
  })

  it('tells a state from any other string', () => {
    expect(isAgentAvatarState('thinking')).toBe(true)
    expect(isAgentAvatarState('reviewing')).toBe(false)
    expect(isAgentAvatarState(3)).toBe(false)
  })

  it('draws the face of idle for a state of its own', () => {
    expect(getAgentAvatarFaceState('error')).toBe('error')
    expect(getAgentAvatarFaceState('reviewing')).toBe('idle')
  })
})

describe('agent avatar labels', () => {
  it('merges the overrides over the English defaults', () => {
    expect(getAgentAvatarLabels(undefined)).toEqual(DEFAULT_AGENT_AVATAR_LABELS)
    expect(getAgentAvatarLabels({ thinking: '{name} reads' }).thinking).toBe('{name} reads')
    expect(getAgentAvatarLabels({ thinking: '{name} reads' }).idle).toBe('{name} is idle')
  })

  it('ignores an undefined override and keeps an empty one', () => {
    const labels = getAgentAvatarLabels({ idle: undefined, done: '' })
    expect(labels.idle).toBe('{name} is idle')
    expect(labels.done).toBe('')
  })

  it('keeps the keys of states of its own', () => {
    expect(getAgentAvatarLabels({ reviewing: '{name} is reviewing' }).reviewing).toBe(
      '{name} is reviewing',
    )
  })

  it('has a text for a known state and for an own state that has one', () => {
    expect(hasAgentAvatarLabel('idle', undefined)).toBe(true)
    expect(hasAgentAvatarLabel('reviewing', undefined)).toBe(false)
    expect(hasAgentAvatarLabel('reviewing', { reviewing: 'x' })).toBe(true)
  })
})

describe('agent avatar name', () => {
  it.each([
    { state: 'idle', text: 'Researcher is idle' },
    { state: 'listening', text: 'Researcher is listening' },
    { state: 'thinking', text: 'Researcher is thinking' },
    { state: 'working', text: 'Researcher is working' },
    { state: 'speaking', text: 'Researcher is speaking' },
    { state: 'done', text: 'Researcher is done' },
    { state: 'error', text: 'Researcher had an error' },
    { state: 'asleep', text: 'Researcher is asleep' },
  ])('says $text for the state $state', ({ state, text }) => {
    expect(getAgentAvatarName({ state, name: 'Researcher', labels: undefined })).toBe(text)
  })

  it('uses the name label when there is no name', () => {
    expect(getAgentAvatarName({ state: 'idle', name: undefined, labels: undefined })).toBe(
      'Agent is idle',
    )
    expect(getAgentAvatarName({ state: 'idle', name: '', labels: { name: 'Helper' } })).toBe(
      'Helper is idle',
    )
  })

  it('prefers the name over the name label', () => {
    expect(getAgentAvatarName({ state: 'idle', name: 'Ada', labels: { name: 'Helper' } })).toBe(
      'Ada is idle',
    )
  })

  it('uses the label of a state of its own', () => {
    expect(
      getAgentAvatarName({
        state: 'reviewing',
        name: 'Ada',
        labels: { reviewing: '{name} is reviewing' },
      }),
    ).toBe('Ada is reviewing')
  })

  it('names the agent and the state when a state of its own has no label', () => {
    expect(getAgentAvatarName({ state: 'reviewing', name: 'Ada', labels: undefined })).toBe(
      'Ada, reviewing',
    )
  })

  it('replaces every {name}', () => {
    expect(
      getAgentAvatarName({ state: 'idle', name: 'Ada', labels: { idle: '{name}: {name}' } }),
    ).toBe('Ada: Ada')
  })
})

describe('agent avatar motion', () => {
  it('follows the reduced motion setting in auto', () => {
    expect(resolveAgentAvatarMotion({ motion: 'auto', reducedMotion: false, speed: 1 })).toBe(
      'full',
    )
    expect(resolveAgentAvatarMotion({ motion: 'auto', reducedMotion: true, speed: 1 })).toBe('calm')
    expect(resolveAgentAvatarMotion({ motion: undefined, reducedMotion: true, speed: 1 })).toBe(
      'calm',
    )
  })

  it.each(['full', 'calm', 'still'] as const)('keeps %s whatever the setting', (motion) => {
    expect(resolveAgentAvatarMotion({ motion, reducedMotion: true, speed: 1 })).toBe(motion)
    expect(resolveAgentAvatarMotion({ motion, reducedMotion: false, speed: 1 })).toBe(motion)
  })

  it('is still at speed 0 whatever motion says', () => {
    expect(resolveAgentAvatarMotion({ motion: 'full', reducedMotion: false, speed: 0 })).toBe(
      'still',
    )
    expect(resolveAgentAvatarMotion({ motion: 'auto', reducedMotion: true, speed: 0 })).toBe(
      'still',
    )
  })

  it('limits the speed to 0 to 4 and takes 1 for a missing one', () => {
    expect(resolveAgentAvatarSpeed(undefined)).toBe(1)
    expect(resolveAgentAvatarSpeed(Number.NaN)).toBe(1)
    expect(resolveAgentAvatarSpeed(-2)).toBe(0)
    expect(resolveAgentAvatarSpeed(2.5)).toBe(2.5)
    expect(resolveAgentAvatarSpeed(9)).toBe(4)
  })

  it('limits the look to -1 to 1 on each axis', () => {
    expect(resolveAgentAvatarLook(undefined)).toEqual({ x: 0, y: 0 })
    expect(resolveAgentAvatarLook({ x: 3, y: -3 })).toEqual({ x: 1, y: -1 })
    expect(resolveAgentAvatarLook({ x: 0.25 })).toEqual({ x: 0.25, y: 0 })
    expect(resolveAgentAvatarLook({ x: Number.NaN })).toEqual({ x: 0, y: 0 })
  })

  it('limits the seed to 0 to 1 and falls back when it is missing', () => {
    expect(resolveAgentAvatarSeed(undefined, 0.3)).toBe(0.3)
    expect(resolveAgentAvatarSeed(Number.NaN, 0.3)).toBe(0.3)
    expect(resolveAgentAvatarSeed(2, 0.3)).toBe(1)
    expect(resolveAgentAvatarSeed(-1, 0.3)).toBe(0)
    expect(resolveAgentAvatarSeed(0.7, 0.3)).toBe(0.7)
  })

  it('gives each instance a seed from 0 to 1 and not the same one twice in a row', () => {
    const seeds = [0, 1, 2, 3].map(getAgentAvatarSeed)
    for (const seed of seeds) {
      expect(seed).toBeGreaterThanOrEqual(0)
      expect(seed).toBeLessThan(1)
    }
    expect(new Set(seeds).size).toBe(4)
  })
})

describe('agent avatar announcer', () => {
  const run = (
    announcer: AgentAvatarAnnouncer,
    state: string,
    now: number,
    options: { announce?: boolean; delay?: number } = {},
  ) =>
    stepAgentAvatarAnnouncer(announcer, {
      state,
      now,
      announce: options.announce ?? true,
      delay: options.delay ?? 1000,
    })

  it('says nothing for the first state', () => {
    const step = run(createAgentAvatarAnnouncer('idle'), 'idle', 0)
    expect(step.say).toBeNull()
    expect(step.wakeAt).toBeNull()
  })

  it('says a state once it has held for the delay', () => {
    let step = run(createAgentAvatarAnnouncer('idle'), 'thinking', 0)
    expect(step.say).toBeNull()
    expect(step.wakeAt).toBe(1000)
    step = run(step.announcer, 'thinking', 999)
    expect(step.say).toBeNull()
    expect(step.wakeAt).toBe(1000)
    step = run(step.announcer, 'thinking', 1000)
    expect(step.say).toBe('thinking')
    expect(step.wakeAt).toBeNull()
    step = run(step.announcer, 'thinking', 5000)
    expect(step.say).toBeNull()
  })

  it('says nothing for a change and its undo inside the delay', () => {
    let step = run(createAgentAvatarAnnouncer('idle'), 'thinking', 0)
    step = run(step.announcer, 'thinking', 1000)
    expect(step.say).toBe('thinking')
    step = run(step.announcer, 'working', 2000)
    step = run(step.announcer, 'thinking', 2400)
    expect(step.say).toBeNull()
    step = run(step.announcer, 'thinking', 3400)
    expect(step.say).toBeNull()
    expect(step.wakeAt).toBeNull()
  })

  it('replaces a waiting state with a newer one', () => {
    let step = run(createAgentAvatarAnnouncer('idle'), 'thinking', 0)
    step = run(step.announcer, 'working', 500)
    expect(step.wakeAt).toBe(1500)
    step = run(step.announcer, 'working', 1000)
    expect(step.say).toBeNull()
    step = run(step.announcer, 'working', 1500)
    expect(step.say).toBe('working')
  })

  it.each(['done', 'error'])('says %s at once', (state) => {
    const step = run(createAgentAvatarAnnouncer('working'), state, 300)
    expect(step.say).toBe(state)
    expect(step.wakeAt).toBeNull()
  })

  it('says idle after a state that was said', () => {
    let step = run(createAgentAvatarAnnouncer('idle'), 'thinking', 0)
    step = run(step.announcer, 'thinking', 1000)
    step = run(step.announcer, 'idle', 1500)
    expect(step.say).toBeNull()
    step = run(step.announcer, 'idle', 2500)
    expect(step.say).toBe('idle')
  })

  it('says nothing for idle or asleep after a state that was not said', () => {
    let step = run(createAgentAvatarAnnouncer('thinking'), 'asleep', 0)
    step = run(step.announcer, 'asleep', 1000)
    expect(step.say).toBeNull()
    step = run(step.announcer, 'idle', 1100)
    step = run(step.announcer, 'idle', 2100)
    expect(step.say).toBeNull()
  })

  it('forgets what was said when announce is false', () => {
    let step = run(createAgentAvatarAnnouncer('idle'), 'thinking', 0)
    step = run(step.announcer, 'thinking', 1000)
    expect(step.say).toBe('thinking')
    step = run(step.announcer, 'error', 1100, { announce: false })
    expect(step.say).toBeNull()
    expect(step.wakeAt).toBeNull()
    step = run(step.announcer, 'idle', 1200)
    step = run(step.announcer, 'idle', 2200)
    expect(step.say).toBeNull()
  })

  it('says a state at once for a delay of 0', () => {
    expect(run(createAgentAvatarAnnouncer('idle'), 'thinking', 0, { delay: 0 }).say).toBe(
      'thinking',
    )
  })
})

describe('agent avatar face', () => {
  it('keeps the grid size', () => {
    expect(AGENT_AVATAR_COLUMNS).toBe(15)
    expect(AGENT_AVATAR_ROWS).toBe(10)
  })

  it.each(AGENT_AVATAR_STATES.map((state) => ({ state })))(
    'has one brightness from 0 to 1 per dot for $state',
    ({ state }) => {
      for (const time of [0, 0.3, 1.7, 4.2, 9.1]) {
        const cells = frame(state, { time, elapsed: time })
        expect(cells).toHaveLength(AGENT_AVATAR_COLUMNS * AGENT_AVATAR_ROWS)
        for (const value of cells) {
          expect(value).toBeGreaterThanOrEqual(0)
          expect(value).toBeLessThanOrEqual(1)
        }
        expect(Math.max(...cells)).toBeGreaterThan(0.25)
      }
    },
  )

  it('draws the eight states differently as a still frame', () => {
    const still = AGENT_AVATAR_STATES.map((state) => frame(state, { motion: 'still' }))
    for (let a = 0; a < still.length; a++) {
      for (let b = a + 1; b < still.length; b++) {
        expect(
          difference(still[a]!, still[b]!),
          `${AGENT_AVATAR_STATES[a]} and ${AGENT_AVATAR_STATES[b]}`,
        ).toBeGreaterThanOrEqual(2)
      }
    }
  })

  it('draws a still frame whatever the time is', () => {
    expect(frame('speaking', { motion: 'still', time: 0 })).toEqual(
      frame('speaking', { motion: 'still', time: 7.3, elapsed: 4 }),
    )
    expect(AGENT_AVATAR_STILL_TIME).toBeGreaterThan(0)
  })

  it('draws the face of idle for a state of its own', () => {
    for (const time of [0, 2.5, 6]) {
      expect(frame('reviewing', { time })).toEqual(frame('idle', { time }))
    }
  })

  it('draws the same frame for the same seed and time', () => {
    expect(frame('idle', { time: 3.3, seed: 0.42 })).toEqual(
      frame('idle', { time: 3.3, seed: 0.42 }),
    )
  })

  it('draws a different frame for another seed at some time', () => {
    let differs = false
    for (let time = 0; time < 30 && !differs; time += 0.25) {
      differs =
        difference(frame('idle', { time, seed: 0.1 }), frame('idle', { time, seed: 0.9 })) > 0
    }
    expect(differs).toBe(true)
  })

  it('makes the same numbers from the same seed', () => {
    const a = createAgentAvatarRandom(0.3)
    const b = createAgentAvatarRandom(0.3)
    const first = [a(), a(), a()]
    expect([b(), b(), b()]).toEqual(first)
    for (const value of first) {
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThan(1)
    }
    expect(createAgentAvatarRandom(0.31)()).not.toBe(first[0])
  })

  it('runs calm at half the speed of full', () => {
    expect(frame('working', { motion: 'calm', time: 2.4 })).toEqual(
      frame('working', { motion: 'full', time: 1.2 }),
    )
    expect(frame('working', { motion: 'calm', time: 2.4 })).not.toEqual(
      frame('working', { motion: 'full', time: 2.4 }),
    )
  })

  it('turns the eyes with the look', () => {
    const ahead = frame('working', { motion: 'full', time: 0 })
    const aside = frame('working', { motion: 'full', time: 0, look: { x: 1, y: 0 } })
    expect(difference(ahead, aside)).toBeGreaterThan(0.5)
  })

  it('does not repeat a dot faster than twice a second', () => {
    expect(AGENT_AVATAR_MAX_RATE_HZ).toBe(2)
    const rate = 60
    const frames = 10 * rate
    for (const state of AGENT_AVATAR_STATES) {
      let previous = frame(state, { time: 0, elapsed: 0 })
      const crossings: number[][] = previous.map(() => [])
      for (let i = 1; i <= frames; i++) {
        const time = i / rate
        const next = frame(state, { time, elapsed: time })
        next.forEach((value, cell) => {
          if ((previous[cell]! - 0.5) * (value - 0.5) < 0) {
            crossings[cell]!.push(i)
          }
        })
        previous = next
      }
      for (const list of crossings) {
        for (let start = 0; start < list.length; start++) {
          const inWindow = list.filter((at) => at >= list[start]! && at < list[start]! + rate)
          expect(inWindow.length, state).toBeLessThanOrEqual(4)
        }
      }
    }
  })
})

describe('agent avatar pose', () => {
  it.each(AGENT_AVATAR_STATES.map((state) => ({ state })))(
    'rests in calm and still for $state',
    ({ state }) => {
      for (const motion of ['calm', 'still'] as const) {
        expect(getAgentAvatarPose(state, { ...base, motion, time: 1.3, elapsed: 0.2 })).toEqual(
          AGENT_AVATAR_REST_POSE,
        )
      }
    },
  )

  it('hops once when done begins and rests after', () => {
    const hop = getAgentAvatarPose('done', { ...base, elapsed: 0.25 })
    expect(hop.y).toBeLessThan(0)
    expect(getAgentAvatarPose('done', { ...base, elapsed: 1 }).y).toBe(0)
  })

  it('shakes when error begins and rests after', () => {
    expect(getAgentAvatarPose('error', { ...base, elapsed: 0.1 }).x).not.toBe(0)
    expect(getAgentAvatarPose('error', { ...base, elapsed: 1 }).x).toBe(0)
  })

  it('tilts while thinking', () => {
    const tilts = [0.4, 1.0, 2.3].map(
      (time) => getAgentAvatarPose('thinking', { ...base, time }).rotate,
    )
    expect(tilts.some((value) => value !== 0)).toBe(true)
  })
})
