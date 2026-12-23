import { describe, expect, it } from 'vitest'
import {
  DEFAULT_TIMER_LABELS,
  TIMER_MAX_DELAY,
  applyTimerAction,
  formatTimerDigital,
  formatTimerLong,
  formatTimerSegment,
  formatTimerUnitLabel,
  getClipboardTimeoutDelay,
  getCrossedTimerMilestone,
  getTimerCompletionDelay,
  getTimerFractionDigits,
  getTimerLabels,
  getTimerMilestoneAnnouncement,
  getTimerNextChangeDelay,
  getTimerProgress,
  getTimerRawMs,
  getTimerSeparator,
  getTimerShownMs,
  getTimerShownUnits,
  getTimerSmallestUnit,
  getTimerSpokenText,
  getTimerStatus,
  getTimerToggleAction,
  getTimerTriggerName,
  getTimerUnits,
  guardTimerMs,
  isTimerActionAvailable,
  normalizeTimerInterval,
  parseTimerTarget,
  quantizeTimerMs,
  toTimerDurationString,
} from '../src'
import type { TimerAction, TimerLargestUnit, TimerStatus } from '../src'

function digital(
  ms: number,
  options: {
    reference?: number
    interval?: number
    largestUnit?: TimerLargestUnit
    locale?: string
  } = {},
) {
  const { interval = 1000, largestUnit = 'days', locale = 'en-US' } = options
  const time = getTimerUnits(ms, largestUnit)
  const units = getTimerShownUnits(
    Math.max(options.reference ?? 0, Math.abs(ms)),
    getTimerSmallestUnit(interval),
    largestUnit,
  )
  return formatTimerDigital(time, units, locale, getTimerFractionDigits(interval))
}

describe('timer', () => {
  it('shares the largest timeout delay with Clipboard', () => {
    expect(TIMER_MAX_DELAY).toBe(2147483647)
    expect(getClipboardTimeoutDelay(TIMER_MAX_DELAY)).toBe(TIMER_MAX_DELAY)
    expect(getClipboardTimeoutDelay(TIMER_MAX_DELAY + 1)).toBe(null)
  })

  it('merges labels, keeping an empty string and ignoring undefined', () => {
    const labels = getTimerLabels({ completed: '', pause: undefined })
    expect(labels.completed).toBe('')
    expect(labels.pause).toBe('Pause')
  })

  it('parses a target from a Date, a number or a string', () => {
    expect(parseTimerTarget(new Date(1000))).toBe(1000)
    expect(parseTimerTarget(2000)).toBe(2000)
    expect(parseTimerTarget('1970-01-01T00:00:03Z')).toBe(3000)
    expect(parseTimerTarget('not a date')).toBe(null)
    expect(parseTimerTarget(undefined)).toBe(null)
  })

  it('falls back to 1000 for an invalid interval', () => {
    expect(normalizeTimerInterval(0)).toBe(1000)
    expect(normalizeTimerInterval(Number.NaN)).toBe(1000)
    expect(normalizeTimerInterval(-5)).toBe(1000)
    expect(normalizeTimerInterval(100)).toBe(100)
  })

  describe('the shown time', () => {
    const countdown = {
      mode: 'countdown',
      duration: 300000,
      target: null,
      overtime: false,
    } as const
    const stopwatch = {
      mode: 'stopwatch',
      duration: undefined,
      target: null,
      overtime: false,
    } as const

    it('derives the raw time from the value and the clock', () => {
      const value = { elapsed: 1000, startedAt: 5000 }
      expect(getTimerRawMs(countdown, value, 6000)).toBe(298000)
      expect(getTimerRawMs(stopwatch, value, 6000)).toBe(2000)
      expect(getTimerRawMs({ ...countdown, target: 10000 }, value, 6000)).toBe(4000)
    })

    it('rounds a countdown up and a stopwatch down', () => {
      expect(quantizeTimerMs(299001, 1000, 'countdown')).toBe(300000)
      expect(quantizeTimerMs(299000, 1000, 'countdown')).toBe(299000)
      expect(quantizeTimerMs(999, 1000, 'stopwatch')).toBe(0)
      expect(quantizeTimerMs(-500, 1000, 'countdown')).toBe(0)
      expect(Object.is(quantizeTimerMs(-500, 1000, 'countdown'), -0)).toBe(false)
    })

    it('holds the end without overtime and counts past it with', () => {
      expect(getTimerShownMs(-5300, { ...countdown, interval: 1000 })).toBe(0)
      expect(getTimerShownMs(-5300, { ...countdown, overtime: true, interval: 1000 })).toBe(-5000)
      expect(getTimerShownMs(12500, { ...stopwatch, duration: 10000, interval: 1000 })).toBe(10000)
    })

    it('never moves backwards while guarded', () => {
      expect(guardTimerMs(null, 5000, 'countdown')).toBe(5000)
      expect(guardTimerMs(4000, 5000, 'countdown')).toBe(4000)
      expect(guardTimerMs(4000, 3000, 'countdown')).toBe(3000)
      expect(guardTimerMs(4000, 3000, 'stopwatch')).toBe(4000)
    })
  })

  it.each([
    {
      name: 'ended',
      options: { ended: true, running: true, elapsed: 5, target: false },
      status: 'completed',
    },
    {
      name: 'running',
      options: { ended: false, running: true, elapsed: 0, target: false },
      status: 'running',
    },
    {
      name: 'idle',
      options: { ended: false, running: false, elapsed: 0, target: false },
      status: 'idle',
    },
    {
      name: 'paused',
      options: { ended: false, running: false, elapsed: 5, target: false },
      status: 'paused',
    },
    {
      name: 'a paused target',
      options: { ended: false, running: false, elapsed: 0, target: true },
      status: 'paused',
    },
  ])('derives the status: $name', ({ options, status }) => {
    expect(getTimerStatus(options)).toBe(status)
  })

  describe('actions', () => {
    const table: Record<TimerAction, TimerStatus[]> = {
      toggle: ['idle', 'running', 'paused', 'completed'],
      start: ['idle'],
      pause: ['running'],
      resume: ['paused'],
      reset: ['running', 'paused', 'completed'],
      restart: ['idle', 'running', 'paused', 'completed'],
      add: ['running', 'paused'],
    }
    const statuses: TimerStatus[] = ['idle', 'running', 'paused', 'completed']

    it.each(Object.entries(table).map(([action, available]) => ({ action, available })))(
      'offers $action in its statuses',
      ({ action, available }) => {
        for (const status of statuses) {
          expect(
            isTimerActionAvailable(action as TimerAction, status, {
              mode: 'countdown',
              target: false,
            }),
          ).toBe(available.includes(status))
        }
      },
    )

    it('offers only pause and resume with a target', () => {
      const options = { mode: 'countdown', target: true } as const
      expect(isTimerActionAvailable('toggle', 'running', options)).toBe(true)
      expect(isTimerActionAvailable('toggle', 'completed', options)).toBe(false)
      expect(isTimerActionAvailable('pause', 'running', options)).toBe(true)
      expect(isTimerActionAvailable('resume', 'paused', options)).toBe(true)
      for (const action of ['start', 'reset', 'restart', 'add'] as const) {
        expect(isTimerActionAvailable(action, 'running', options)).toBe(false)
      }
    })

    it('does not add time to a stopwatch', () => {
      expect(isTimerActionAvailable('add', 'running', { mode: 'stopwatch', target: false })).toBe(
        false,
      )
    })

    it('toggles by status', () => {
      expect(getTimerToggleAction('idle', false)).toBe('start')
      expect(getTimerToggleAction('running', false)).toBe('pause')
      expect(getTimerToggleAction('paused', false)).toBe('resume')
      expect(getTimerToggleAction('completed', false)).toBe('restart')
      expect(getTimerToggleAction('completed', true)).toBe(null)
    })

    it('applies each action to the value', () => {
      const base = { mode: 'countdown', target: false } as const
      expect(
        applyTimerAction({ elapsed: 0, startedAt: null }, 'start', 100, {
          ...base,
          status: 'idle',
        }),
      ).toEqual({ elapsed: 0, startedAt: 100 })
      expect(
        applyTimerAction({ elapsed: 50, startedAt: 100 }, 'pause', 700, {
          ...base,
          status: 'running',
        }),
      ).toEqual({ elapsed: 650, startedAt: null })
      expect(
        applyTimerAction({ elapsed: 650, startedAt: null }, 'resume', 900, {
          ...base,
          status: 'paused',
        }),
      ).toEqual({ elapsed: 650, startedAt: 900 })
      expect(
        applyTimerAction({ elapsed: 650, startedAt: null }, 'reset', 900, {
          ...base,
          status: 'paused',
        }),
      ).toEqual({ elapsed: 0, startedAt: null })
      expect(
        applyTimerAction({ elapsed: 650, startedAt: null }, 'restart', 900, {
          ...base,
          status: 'completed',
        }),
      ).toEqual({ elapsed: 0, startedAt: 900 })
      expect(
        applyTimerAction({ elapsed: 650, startedAt: 10 }, 'add', 900, {
          ...base,
          status: 'running',
          amount: 30000,
        }),
      ).toEqual({ elapsed: -29350, startedAt: 10 })
      expect(
        applyTimerAction({ elapsed: 650, startedAt: null }, 'toggle', 900, {
          ...base,
          status: 'completed',
        }),
      ).toEqual({ elapsed: 0, startedAt: 900 })
    })

    it('returns null for an action that does not apply', () => {
      const options = { mode: 'countdown', target: false, status: 'idle' } as const
      expect(applyTimerAction({ elapsed: 0, startedAt: null }, 'pause', 0, options)).toBe(null)
      expect(
        applyTimerAction({ elapsed: 0, startedAt: null }, 'start', 0, { ...options, target: true }),
      ).toBe(null)
    })

    it.each([-1, Number.NaN, Number.POSITIVE_INFINITY])('returns null for adding %s', (amount) => {
      const options = { mode: 'countdown', target: false, amount } as const
      expect(
        applyTimerAction({ elapsed: 650, startedAt: 10 }, 'add', 900, {
          ...options,
          status: 'running',
        }),
      ).toBe(null)
      expect(
        applyTimerAction({ elapsed: 650, startedAt: null }, 'add', 900, {
          ...options,
          status: 'paused',
        }),
      ).toBe(null)
    })
  })

  describe('units and format', () => {
    it('balances from largestUnit', () => {
      expect(getTimerUnits(180000000, 'hours')).toMatchObject({ days: 0, hours: 50, minutes: 0 })
      expect(getTimerUnits(-5300, 'days')).toMatchObject({
        negative: true,
        seconds: 5,
        milliseconds: 300,
      })
    })

    it('takes the smallest unit from interval', () => {
      expect(getTimerSmallestUnit(86400000)).toBe('days')
      expect(getTimerSmallestUnit(3600000)).toBe('hours')
      expect(getTimerSmallestUnit(60000)).toBe('minutes')
      expect(getTimerSmallestUnit(1000)).toBe('seconds')
      expect(getTimerSmallestUnit(100)).toBe('milliseconds')
      expect([999, 100, 99, 10, 9].map(getTimerFractionDigits)).toEqual([1, 1, 2, 2, 3])
    })

    it.each([
      { name: '5 minutes', ms: 300000, reference: 300000, text: '5:00' },
      { name: 'an hour', ms: 3725000, reference: 3725000, text: '1:02:05' },
      {
        name: 'a two-hour countdown near its end',
        ms: 3599000,
        reference: 7200000,
        text: '0:59:59',
      },
      { name: 'days', ms: 183845000, reference: 0, text: '2 days, 3:04:05' },
      {
        name: 'weeks',
        ms: 788645000,
        reference: 0,
        text: '1 wk, 2 days, 3:04:05',
        largestUnit: 'weeks' as const,
      },
      {
        name: 'largestUnit hours',
        ms: 180000000,
        reference: 180000000,
        text: '50:00:00',
        largestUnit: 'hours' as const,
      },
      { name: 'a stopwatch past an hour', ms: 3600000, reference: 0, text: '1:00:00' },
      { name: 'tenths', ms: 299900, reference: 300000, text: '4:59.9', interval: 100 },
      { name: 'overtime', ms: -5000, reference: 300000, text: '-0:05' },
    ])('draws $name as $text', ({ ms, reference, text, interval, largestUnit }) => {
      expect(digital(ms, { reference, interval, largestUnit })).toBe(text)
    })

    it('draws in the locale', () => {
      expect(digital(5300, { reference: 300000, interval: 100, locale: 'de-DE' })).toBe('0:05,3')
      expect(digital(3845000, { reference: 3845000, locale: 'fi' })).toBe('1.04.05')
      expect(digital(3845000, { reference: 3845000, locale: 'ar-EG' })).toBe('١:٠٤:٠٥')
      expect(getTimerSeparator('fi')).toBe('.')
    })

    it('speaks the long form without zero units', () => {
      expect(formatTimerLong(getTimerUnits(3605000, 'days'), 'en-US')).toBe('1 hour, 5 seconds')
      expect(formatTimerLong(getTimerUnits(0, 'days'), 'en-US')).toBe('0 seconds')
      expect(formatTimerLong(getTimerUnits(299900, 'days'), 'en-US')).toBe('4 minutes, 59 seconds')
      expect(formatTimerLong(getTimerUnits(3899000, 'days'), 'de-DE')).toBe(
        '1 Stunde, 4 Minuten und 59 Sekunden',
      )
    })

    it('speaks overtime inside its label', () => {
      expect(getTimerSpokenText(getTimerUnits(-5000, 'days'), 'en-US', DEFAULT_TIMER_LABELS)).toBe(
        '5 seconds over',
      )
    })

    it('pads Segments, the first unpadded only at largestUnit', () => {
      const time = getTimerUnits(300000, 'days')
      const options = { first: false, fractionDigits: 0, locale: 'en-US' }
      expect(formatTimerSegment(time, 'minutes', options)).toBe('05')
      expect(formatTimerSegment(time, 'days', { ...options, first: true })).toBe('0')
      expect(
        formatTimerSegment(getTimerUnits(900, 'days'), 'milliseconds', {
          ...options,
          fractionDigits: 1,
        }),
      ).toBe('9')
    })

    it('names a unit for its value', () => {
      expect(formatTimerUnitLabel('minutes', 1, 'long', 'en-US')).toBe('minute')
      expect(formatTimerUnitLabel('minutes', 5, 'long', 'en-US')).toBe('minutes')
      expect(formatTimerUnitLabel('minutes', 5, 'short', 'en-US')).toBe('min')
    })

    it.each([
      { ms: 300000, text: 'PT5M' },
      { ms: 299000, text: 'PT4M59S' },
      { ms: 183845000, text: 'P2DT3H4M5S' },
      { ms: 0, text: 'PT0S' },
      { ms: 5300, text: 'PT5.3S' },
      { ms: -5000, text: 'PT5S' },
      { ms: 172800000, text: 'P2D' },
    ])('writes $ms ms as $text', ({ ms, text }) => {
      expect(toTimerDurationString(ms)).toBe(text)
    })
  })

  describe('scheduling', () => {
    it('waits until the next boundary of the shown time', () => {
      expect(getTimerNextChangeDelay(300000, 1000, 'countdown')).toBe(1000)
      expect(getTimerNextChangeDelay(299500, 1000, 'countdown')).toBe(500)
      expect(getTimerNextChangeDelay(0, 1000, 'stopwatch')).toBe(1000)
      expect(getTimerNextChangeDelay(999, 1000, 'stopwatch')).toBe(1)
      expect(getTimerNextChangeDelay(-500, 1000, 'countdown')).toBe(500)
    })

    it('waits until the end', () => {
      const options = {
        mode: 'countdown',
        duration: 300000,
        target: null,
        overtime: false,
      } as const
      expect(getTimerCompletionDelay(1200, options)).toBe(1200)
      expect(getTimerCompletionDelay(-50, options)).toBe(0)
      expect(
        getTimerCompletionDelay(4000, { ...options, mode: 'stopwatch', duration: 10000 }),
      ).toBe(6000)
      expect(
        getTimerCompletionDelay(4000, { ...options, mode: 'stopwatch', duration: undefined }),
      ).toBe(null)
    })
  })

  describe('milestones', () => {
    it('gives the last milestone crossed', () => {
      expect(getCrossedTimerMilestone(120000, 5000, [60000, 10000], 'countdown')).toBe(10000)
      expect(getCrossedTimerMilestone(61000, 60000, [60000, 10000], 'countdown')).toBe(60000)
      expect(getCrossedTimerMilestone(60000, 59000, [60000], 'countdown')).toBe(null)
      expect(getCrossedTimerMilestone(59000, 61000, [60000, 30000], 'stopwatch')).toBe(60000)
      expect(getCrossedTimerMilestone(null, 0, [60000], 'countdown')).toBe(null)
    })

    it('says the milestone in its label', () => {
      const options = {
        mode: 'countdown',
        largestUnit: 'days',
        locale: 'en-US',
        labels: DEFAULT_TIMER_LABELS,
      } as const
      expect(getTimerMilestoneAnnouncement(60000, options)).toBe('1 minute left')
      expect(getTimerMilestoneAnnouncement(60000, { ...options, mode: 'stopwatch' })).toBe(
        '1 minute elapsed',
      )
      expect(
        getTimerMilestoneAnnouncement(60000, {
          ...options,
          labels: { ...DEFAULT_TIMER_LABELS, remaining: '' },
        }),
      ).toBe('')
    })
  })

  it('gives the progress over duration, clamped', () => {
    const options = { mode: 'countdown', duration: 300000, target: false } as const
    expect(getTimerProgress(150000, options)).toBe(0.5)
    expect(getTimerProgress(-5000, options)).toBe(1)
    expect(getTimerProgress(330000, options)).toBe(0)
    expect(getTimerProgress(5000, { ...options, duration: undefined })).toBe(null)
  })

  it('names a Trigger by the action it performs', () => {
    const options = {
      status: 'idle',
      target: false,
      amount: 60000,
      largestUnit: 'days',
      locale: 'en-US',
      labels: DEFAULT_TIMER_LABELS,
    } as const
    expect(getTimerTriggerName('toggle', options)).toBe('Start')
    expect(getTimerTriggerName('toggle', { ...options, status: 'running' })).toBe('Pause')
    expect(getTimerTriggerName('toggle', { ...options, status: 'paused' })).toBe('Resume')
    expect(getTimerTriggerName('toggle', { ...options, status: 'completed' })).toBe('Restart')
    expect(getTimerTriggerName('add', options)).toBe('Add 1 minute')
    expect(getTimerTriggerName('reset', options)).toBe('Reset')
  })

  it('never reads Intl.DurationFormat', () => {
    const intl = Intl as unknown as Record<string, unknown>
    const original = intl.DurationFormat
    intl.DurationFormat = () => {
      throw new Error('read DurationFormat')
    }
    try {
      expect(formatTimerLong(getTimerUnits(3899000, 'days'), 'en-US')).toBe(
        '1 hour, 4 minutes, 59 seconds',
      )
    } finally {
      intl.DurationFormat = original
    }
  })
})
