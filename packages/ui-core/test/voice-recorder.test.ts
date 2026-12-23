import { describe, expect, it } from 'vitest'
import {
  DEFAULT_VOICE_RECORDER_LABELS,
  VOICE_RECORDER_IDLE,
  VoiceRecorderPeaks,
  getVoiceRecorderAnnouncement,
  getVoiceRecorderBarCount,
  getVoiceRecorderBars,
  getVoiceRecorderButtonName,
  getVoiceRecorderElapsed,
  getVoiceRecorderError,
  getVoiceRecorderErrorLabel,
  getVoiceRecorderFileName,
  getVoiceRecorderLabels,
  getVoiceRecorderLevel,
  getVoiceRecorderLimit,
  getVoiceRecorderMimeType,
  getVoiceRecorderRequestError,
  getVoiceRecorderSlide,
  getVoiceRecorderStatus,
  getVoiceRecorderSteppedLevel,
  getVoiceRecorderSupport,
  getVoiceRecorderTimeText,
  isVoiceRecorderButtonUnavailable,
  pauseVoiceRecorderClock,
  pushVoiceRecorderLevel,
  reduceVoiceRecorder,
  resampleVoiceRecorderPeaks,
  resumeVoiceRecorderClock,
  startVoiceRecorderClock,
} from '../src/voice-recorder'
import type { VoiceRecorderEvent, VoiceRecorderMachine } from '../src/voice-recorder'

const run = (events: VoiceRecorderEvent[], from: VoiceRecorderMachine = VOICE_RECORDER_IDLE) =>
  events.reduce(reduceVoiceRecorder, from)
const request = { type: 'request', holding: false } as const
const hold = { type: 'request', holding: true } as const
const grant = { type: 'grant', muted: false } as const
const labels = DEFAULT_VOICE_RECORDER_LABELS

describe('reduceVoiceRecorder', () => {
  it('goes through a take', () => {
    expect(run([request]).phase).toBe('requesting')
    expect(run([request, grant]).phase).toBe('recording')
    expect(run([request, grant, { type: 'pause' }]).phase).toBe('paused')
    expect(run([request, grant, { type: 'pause' }, { type: 'resume' }]).phase).toBe('recording')
    expect(run([request, grant, { type: 'pause' }, { type: 'stop' }]).phase).toBe('stopping')
    expect(run([request, grant, { type: 'stop' }, { type: 'settle' }])).toEqual(VOICE_RECORDER_IDLE)
  })

  it('keeps the machine for an event that does not apply', () => {
    const requesting = run([request])
    for (const event of [hold, { type: 'stop' }, { type: 'pause' }, { type: 'settle' }] as const) {
      expect(reduceVoiceRecorder(requesting, event)).toBe(requesting)
    }
    expect(run([grant])).toBe(VOICE_RECORDER_IDLE)
    expect(run([{ type: 'cancel' }])).toBe(VOICE_RECORDER_IDLE)
  })

  it('discards from every phase', () => {
    for (const events of [[request], [request, grant], [request, grant, { type: 'stop' }]]) {
      expect(run([...(events as VoiceRecorderEvent[]), { type: 'cancel' }])).toBe(
        VOICE_RECORDER_IDLE,
      )
    }
  })

  it('keeps an error until the next start', () => {
    const failed = run([request, { type: 'fail', error: 'not-allowed' }])
    expect(failed).toEqual({ ...VOICE_RECORDER_IDLE, error: 'not-allowed' })
    expect(run([request], failed).error).toBe(null)
  })

  it('arms the discard only while held, and a latch or a stop drops both flags', () => {
    const slide = { type: 'slide', cancelArmed: true } as const
    expect(run([request, grant, slide]).cancelArmed).toBe(false)
    const armed = run([hold, grant, slide])
    expect(armed).toMatchObject({ holding: true, cancelArmed: true })
    expect(run([{ type: 'slide', cancelArmed: false }], armed).cancelArmed).toBe(false)
    const flags = { holding: false, cancelArmed: false }
    expect(run([{ type: 'latch' }], armed)).toMatchObject({ phase: 'recording', ...flags })
    expect(run([{ type: 'stop' }], armed)).toMatchObject({ phase: 'stopping', ...flags })
  })

  it('follows the mute of the microphone only during a take', () => {
    const mute = { type: 'mute', muted: true } as const
    expect(run([request, grant, mute]).muted).toBe(true)
    expect(run([mute]).muted).toBe(false)
    expect(run([request, grant, mute, { type: 'stop' }]).muted).toBe(false)
  })
})

describe('status and error', () => {
  const facts = { machine: VOICE_RECORDER_IDLE, recorded: false, unsupported: null }

  it('is the take first, then the recording, then what the browser says', () => {
    expect(getVoiceRecorderStatus(facts)).toBe('idle')
    expect(getVoiceRecorderStatus({ ...facts, unsupported: 'unsupported' })).toBe('unsupported')
    const recorded = { ...facts, recorded: true, unsupported: 'unsupported' } as const
    expect(getVoiceRecorderStatus(recorded)).toBe('recorded')
    expect(getVoiceRecorderStatus({ ...recorded, machine: run([request, grant]) })).toBe(
      'recording',
    )
  })

  it('shows a failure, and an unsupported browser while there is no recording', () => {
    const unsupported = 'insecure-context' as const
    expect(getVoiceRecorderError(facts)).toBe(null)
    expect(getVoiceRecorderError({ ...facts, unsupported })).toBe('insecure-context')
    expect(getVoiceRecorderError({ ...facts, unsupported, recorded: true })).toBe(null)
    const machine = run([{ type: 'fail', error: 'recorder' }])
    expect(getVoiceRecorderError({ ...facts, machine, recorded: true })).toBe('recorder')
  })

  it.each([
    { status: 'unsupported', trigger: true, pause: true, cancel: true },
    { status: 'idle', trigger: false, pause: true, cancel: true },
    { status: 'requesting', trigger: false, pause: true, cancel: false },
    { status: 'recording', trigger: false, pause: false, cancel: false },
    { status: 'paused', trigger: false, pause: false, cancel: false },
    { status: 'stopping', trigger: true, pause: true, cancel: false },
    { status: 'recorded', trigger: true, pause: true, cancel: false },
  ] as const)('knows which buttons do nothing while $status', ({ status, ...buttons }) => {
    for (const button of ['trigger', 'pause', 'cancel'] as const) {
      expect(isVoiceRecorderButtonUnavailable(button, status)).toBe(buttons[button])
    }
  })

  it.each([
    { name: 'NotAllowedError', error: 'not-allowed' },
    { name: 'SecurityError', error: 'not-allowed' },
    { name: 'NotFoundError', error: 'not-found' },
    { name: 'OverconstrainedError', error: 'not-found' },
    { name: 'NotReadableError', error: 'in-use' },
    { name: 'AbortError', error: 'in-use' },
    { name: 'TypeError', error: 'recorder' },
  ])('maps $name to $error', ({ name, error }) => {
    expect(getVoiceRecorderRequestError({ name })).toBe(error)
  })

  it('tells an insecure page from a browser that cannot record', () => {
    const all = { secure: true, microphone: true, recorder: true }
    expect(getVoiceRecorderSupport(all)).toBe(null)
    expect(getVoiceRecorderSupport({ ...all, secure: false, microphone: false })).toBe(
      'insecure-context',
    )
    expect(getVoiceRecorderSupport({ ...all, microphone: false })).toBe('unsupported')
    expect(getVoiceRecorderSupport({ ...all, recorder: false })).toBe('unsupported')
  })
})

describe('the clock', () => {
  it('leaves out the pauses', () => {
    const paused = pauseVoiceRecorderClock(startVoiceRecorderClock(1000), 3000)
    expect(getVoiceRecorderElapsed(paused, 9000)).toBe(2000)
    const resumed = resumeVoiceRecorderClock(paused, 9000)
    expect(getVoiceRecorderElapsed(resumed, 9500)).toBe(2500)
    expect(resumeVoiceRecorderClock(resumed, 9600)).toBe(resumed)
  })

  it('counts what is left of the limit and to its warning', () => {
    const at = (elapsed: number, maxDuration?: number, warningTime = 10) =>
      getVoiceRecorderLimit({ elapsed, maxDuration, warningTime })
    expect(at(0)).toEqual({ end: null, warning: null })
    expect(at(0, 60)).toEqual({ end: 60000, warning: 50000 })
    expect(at(20000, 60)).toEqual({ end: 40000, warning: 30000 })
    expect(at(50000, 60)).toEqual({ end: 10000, warning: null })
    expect(at(0, 10)).toEqual({ end: 10000, warning: null })
    expect(at(0, 60, 0)).toEqual({ end: 60000, warning: null })
  })
})

describe('the waveform', () => {
  it('reads the level of a block as its largest distance from silence', () => {
    expect(getVoiceRecorderLevel([0.1, -0.6, 0.3])).toBe(0.6)
    expect(getVoiceRecorderLevel([1.4])).toBe(1)
    expect(getVoiceRecorderLevel([])).toBe(0)
  })

  it('steps the level for less motion', () => {
    expect([0, 0.1, 0.25, 0.3, 1].map(getVoiceRecorderSteppedLevel)).toEqual([
      0, 0.25, 0.25, 0.5, 1,
    ])
  })

  it('resamples by the largest of each group and repeats a short list', () => {
    expect(resampleVoiceRecorderPeaks([0.1, 0.5, 0.2, 0.3], 2)).toEqual([0.5, 0.3])
    expect(resampleVoiceRecorderPeaks([0.1, 0.5], 4)).toEqual([0.1, 0.1, 0.5, 0.5])
    expect(resampleVoiceRecorderPeaks([], 3)).toEqual([0, 0, 0])
  })

  it('keeps a bounded list of a long take, with its loudest levels in place', () => {
    const peaks = new VoiceRecorderPeaks(8)
    for (let index = 0; index < 10000; index += 1) peaks.add(index === 6000 ? 0.9 : 0.1)
    expect(peaks.size).toBeLessThan(16)
    const read = peaks.read(10)
    expect(read).toHaveLength(10)
    expect(read.filter((level) => level === 0.9)).toHaveLength(1)
    expect(Math.abs(read.indexOf(0.9) - 6)).toBeLessThanOrEqual(1)
  })

  it('counts the levels of an unfinished group', () => {
    const peaks = new VoiceRecorderPeaks(1)
    for (const level of [0.1, 0.1, 0.8]) peaks.add(level)
    expect(peaks.read(1)).toEqual([0.8])
  })

  it('pushes the newest level in at the end', () => {
    expect(pushVoiceRecorderLevel([], 0.5, 3)).toEqual([0, 0, 0.5])
    expect(pushVoiceRecorderLevel([0.1, 0.2, 0.3], 0.4, 3)).toEqual([0.2, 0.3, 0.4])
    expect(pushVoiceRecorderLevel([0.1], 0.4, 1)).toEqual([0.4])
  })

  it('draws a bar per level around the middle, silence as a thin line', () => {
    expect(getVoiceRecorderBars([0, 1])).toEqual([
      { x: 0.2, y: 48, width: 0.6, height: 4 },
      { x: 1.2, y: 0, width: 0.6, height: 100 },
    ])
  })

  it('takes a whole count of bars, at least one', () => {
    expect([4.7, 0, -3, NaN].map(getVoiceRecorderBarCount)).toEqual([4, 1, 1, 48])
  })
})

describe('getVoiceRecorderSlide', () => {
  const at = (dx: number, dy: number, rtl = false) =>
    getVoiceRecorderSlide({ dx, dy, rtl, cancelDistance: 80, lockDistance: 40 })

  it('arms the discard toward the inline start, mirrored right to left', () => {
    expect(at(-40, 0)).toMatchObject({ cancelProgress: 0.5, cancelArmed: false })
    expect(at(-80, 0)).toMatchObject({ cancelProgress: 1, cancelArmed: true })
    expect(at(80, 0)).toMatchObject({ cancelProgress: 0, cancelArmed: false })
    expect(at(80, 0, true).cancelArmed).toBe(true)
    expect(at(-80, 0, true).cancelArmed).toBe(false)
  })

  it('locks upward only', () => {
    expect(at(0, -20)).toMatchObject({ lockProgress: 0.5, locked: false })
    expect(at(0, -40).locked).toBe(true)
    expect(at(0, 90)).toMatchObject({ lockProgress: 0, locked: false })
  })

  it('takes the longer movement of a diagonal', () => {
    expect(at(-90, -60)).toMatchObject({ cancelArmed: true, locked: false })
    expect(at(-90, -120)).toMatchObject({ cancelArmed: false, locked: true })
  })
})

describe('the file', () => {
  it('takes the first format the browser records', () => {
    const supported = (type: string) => type !== 'audio/mp4'
    expect(getVoiceRecorderMimeType(['audio/mp4', 'audio/webm'], supported)).toBe('audio/webm')
    expect(getVoiceRecorderMimeType('audio/mp4', supported)).toBe(undefined)
    expect(getVoiceRecorderMimeType(undefined, supported)).toBe(undefined)
  })

  it.each([
    { type: 'audio/webm;codecs=opus', name: 'voice-message.webm' },
    { type: 'audio/mp4', name: 'voice-message.m4a' },
    { type: 'Audio/Ogg; codecs=opus', name: 'voice-message.ogg' },
    { type: '', name: 'voice-message' },
  ])('names a file of type "$type" $name', ({ type, name }) => {
    expect(getVoiceRecorderFileName(type)).toBe(name)
  })
})

describe('the texts', () => {
  it('merges the labels, and an empty one stays empty', () => {
    const merged = getVoiceRecorderLabels({ recording: '', pause: undefined, cancel: 'Delete' })
    expect(merged).toEqual({ ...labels, recording: '', cancel: 'Delete' })
    expect(getVoiceRecorderAnnouncement('recording', 0, merged, 'en-US')).toBe('')
  })

  it('names Pause by what it does and never renames the Trigger', () => {
    expect(getVoiceRecorderButtonName('pause', 'recording', labels)).toBe('Pause recording')
    expect(getVoiceRecorderButtonName('pause', 'paused', labels)).toBe('Resume recording')
    expect(getVoiceRecorderButtonName('trigger', 'recording', labels)).toBe('Record voice message')
    expect(getVoiceRecorderButtonName('trigger', 'idle', labels)).toBe('Record voice message')
  })

  it('announces durations in whole units of the locale', () => {
    expect(getVoiceRecorderAnnouncement('stopped', 65.8, labels, 'en-US')).toBe(
      'Recording stopped, 1 minute, 5 seconds',
    )
    expect(getVoiceRecorderAnnouncement('timeLeft', 10, labels, 'en-US')).toBe('10 seconds left')
  })

  it('has a text for every error', () => {
    const errors = [
      'unsupported',
      'insecure-context',
      'not-allowed',
      'not-found',
      'in-use',
      'empty',
      'recorder',
    ] as const
    const texts = errors.map((error) => getVoiceRecorderErrorLabel(error, labels))
    expect(texts.every(Boolean)).toBe(true)
    expect(new Set(texts).size).toBe(errors.length)
  })

  it('draws and says the time recorded, or left', () => {
    const at = (type: 'elapsed' | 'remaining', elapsed: number, maxDuration?: number) =>
      getVoiceRecorderTimeText({ type, elapsed, maxDuration, labels, locale: 'en-US' })
    expect(at('elapsed', 65.9)).toEqual({ drawn: '1:05', spoken: '1 minute, 5 seconds recorded' })
    expect(at('remaining', 65, 120)).toEqual({ drawn: '0:55', spoken: '55 seconds left' })
    expect(at('remaining', 130, 120).drawn).toBe('0:00')
    expect(at('remaining', 5)).toEqual(at('elapsed', 5))
  })
})
