import { describe, expect, it } from 'vitest'
import {
  DEFAULT_SCHEDULER_LABELS,
  REASONS,
  addMinutes,
  extendSchedulerSelection,
  formatSchedulerMinutes,
  getSchedulerEventLabel,
  getSchedulerGridData,
  getSchedulerKeyTarget,
  getSchedulerMoreLabel,
  getSchedulerNavigation,
  getSchedulerRange,
  getSchedulerSegments,
  getSchedulerSlotLabel,
  getSchedulerSlots,
  getSchedulerTabStop,
  isSchedulerEmpty,
  isSchedulerRangeAvailable,
  layoutSchedulerSegments,
  moveSchedulerEvent,
  parseSchedulerTime,
  resizeSchedulerEvent,
  resolveSchedulerModel,
  snapSchedulerMinutes,
} from '../src'
import type { DateString, DateTimeString, SchedulerEvent, SchedulerModelInput } from '../src'

const WEEK = { firstDay: 0, weekend: [0, 6], agendaDays: 7, fixedWeeks: false }

function model(input: Partial<SchedulerModelInput> = {}) {
  return resolveSchedulerModel({
    view: 'week',
    date: '2026-11-10' as DateString,
    events: [],
    value: null,
    slotDuration: 30,
    snapDuration: 15,
    largeStep: 60,
    defaultEventDuration: 60,
    minTime: '08:00',
    maxTime: '14:00',
    agendaDays: 7,
    fixedWeeks: false,
    locale: 'en-US',
    rtl: false,
    today: '2026-11-10' as DateString,
    now: null,
    readOnly: false,
    disabled: false,
    labels: DEFAULT_SCHEDULER_LABELS,
    ...input,
  })
}

const event = (id: string, start: string, end: string, extra: Partial<SchedulerEvent> = {}) =>
  ({ id, title: id, start, end, ...extra }) as SchedulerEvent

describe('scheduler', () => {
  it('adds the today-press reason', () => {
    expect(REASONS.todayPress).toBe('today-press')
  })

  it('checks timed month drops against occupied days up to the exclusive end', () => {
    const month = model({ view: 'month', isSlotUnavailable: (day) => day === '2026-11-11' })
    const start = '2026-11-10T10:00' as DateTimeString
    expect(
      isSchedulerRangeAvailable(month, { start, end: '2026-11-11T11:00' as DateTimeString }),
    ).toBe(false)
    expect(
      isSchedulerRangeAvailable(month, { start, end: '2026-11-11T00:00' as DateTimeString }),
    ).toBe(true)
  })

  describe('wall-clock values', () => {
    it('parses times, accepting 24:00 as the end of the day and refusing the rest', () => {
      expect(parseSchedulerTime('09:30')).toBe(570)
      expect(parseSchedulerTime('24:00')).toBe(1440)
      expect(parseSchedulerTime('24:30')).toBe(null)
      expect(parseSchedulerTime('9:30')).toBe(null)
      expect(parseSchedulerTime(930)).toBe(null)
      expect(formatSchedulerMinutes(1440)).toBe('24:00')
    })

    it('rolls minutes over days without Date', () => {
      expect(addMinutes('2026-11-10T23:30' as DateTimeString, 60)).toBe('2026-11-11T00:30')
      expect(addMinutes('2026-12-31T23:00' as DateTimeString, 120)).toBe('2027-01-01T01:00')
      expect(addMinutes('2026-11-10T00:15' as DateTimeString, -30)).toBe('2026-11-09T23:45')
    })

    it('snaps to the nearest step', () => {
      expect(snapSchedulerMinutes(22, 15)).toBe(15)
      expect(snapSchedulerMinutes(23, 15)).toBe(30)
      expect(snapSchedulerMinutes(-7, 15)).toBe(0)
      expect(Object.is(snapSchedulerMinutes(-7, 15), -0)).toBe(false)
    })
  })

  describe('range and navigation', () => {
    it.each([
      { view: 'day', start: '2026-11-10', end: '2026-11-10', count: 1 },
      { view: 'week', start: '2026-11-08', end: '2026-11-14', count: 7 },
      { view: 'workWeek', start: '2026-11-09', end: '2026-11-13', count: 5 },
      { view: 'month', start: '2026-11-01', end: '2026-12-05', count: 35 },
      { view: 'agenda', start: '2026-11-10', end: '2026-11-16', count: 7 },
    ] as const)('gives the $view range with an inclusive end', ({ view, start, end, count }) => {
      const range = getSchedulerRange(view, '2026-11-10' as DateString, WEEK)
      expect(range.start).toBe(start)
      expect(range.end).toBe(end)
      expect(range.days).toHaveLength(count)
    })

    it('pads the month to six weeks with fixedWeeks', () => {
      const range = getSchedulerRange('month', '2026-11-10' as DateString, {
        ...WEEK,
        fixedWeeks: true,
      })
      expect(range.days).toHaveLength(42)
    })

    it('steps by a day, a week, a clamped month and the agenda length', () => {
      expect(getSchedulerNavigation('day', '2026-11-10' as DateString, 1)).toBe('2026-11-11')
      expect(getSchedulerNavigation('week', '2026-11-10' as DateString, -1)).toBe('2026-11-03')
      expect(getSchedulerNavigation('month', '2026-01-31' as DateString, 1)).toBe('2026-02-28')
      expect(getSchedulerNavigation('agenda', '2026-11-10' as DateString, 1, 3)).toBe('2026-11-13')
    })
  })

  describe('slots', () => {
    it('rounds a window that is not a multiple of slotDuration up', () => {
      expect(getSchedulerSlots({ minTime: '08:00', maxTime: '14:15', slotDuration: 30 })).toEqual(
        expect.objectContaining({ min: 480, max: 855, rowCount: 13 }),
      )
      expect(
        getSchedulerSlots({ minTime: '00:00', maxTime: '24:00', slotDuration: 60 }).rowCount,
      ).toBe(24)
    })
  })

  describe('segments and layout', () => {
    it('splits an event past midnight and flags the clipped ends', () => {
      const segments = getSchedulerSegments(
        [event('late', '2026-11-10T22:00', '2026-11-11T02:00')],
        ['2026-11-10', '2026-11-11'] as DateString[],
        { minTime: '00:00', maxTime: '24:00' },
      )
      expect(segments).toEqual([
        expect.objectContaining({ date: '2026-11-10', clippedStart: false, clippedEnd: true }),
        expect.objectContaining({ date: '2026-11-11', clippedStart: true, clippedEnd: false }),
      ])
    })

    it('clips at the window and drops an event wholly outside it', () => {
      const segments = getSchedulerSegments(
        [
          event('early', '2026-11-10T06:00', '2026-11-10T09:00'),
          event('night', '2026-11-10T20:00', '2026-11-10T21:00'),
        ],
        ['2026-11-10'] as DateString[],
        { minTime: '08:00', maxTime: '18:00' },
      )
      expect(segments).toEqual([
        expect.objectContaining({ id: 'early', start: '2026-11-10T08:00', clippedStart: true }),
      ])
    })

    it('gives a one-day all-day event with an exclusive end one segment', () => {
      const segments = getSchedulerSegments(
        [event('holiday', '2026-11-10', '2026-11-11')],
        ['2026-11-10', '2026-11-11'] as DateString[],
        { minTime: '08:00', maxTime: '14:00' },
      )
      expect(segments).toEqual([expect.objectContaining({ date: '2026-11-10', allDay: true })])
    })

    it('lays overlapping events out in columns and lets touching ones share a column', () => {
      const days = ['2026-11-10'] as DateString[]
      const window = { minTime: '08:00', maxTime: '14:00' }
      const layout = layoutSchedulerSegments(
        getSchedulerSegments(
          [
            event('a', '2026-11-10T09:00', '2026-11-10T10:00'),
            event('b', '2026-11-10T09:30', '2026-11-10T10:30'),
            event('c', '2026-11-10T10:00', '2026-11-10T11:00'),
            event('d', '2026-11-10T12:00', '2026-11-10T13:00'),
          ],
          days,
          window,
        ),
        { minTime: '08:00', slotDuration: 30 },
      )
      const byId = Object.fromEntries(layout.map((entry) => [entry.id, entry]))
      expect(byId.a).toEqual(expect.objectContaining({ column: 0, columns: 2, offset: 0, span: 2 }))
      expect(byId.b).toEqual(expect.objectContaining({ column: 1, columns: 2, offset: 0 }))
      expect(byId.c).toEqual(expect.objectContaining({ column: 0, columns: 2 }))
      expect(byId.d).toEqual(expect.objectContaining({ column: 0, columns: 1 }))
    })
  })

  describe('moves and resizes', () => {
    const range = { start: '2026-11-10T09:30', end: '2026-11-10T10:00' }

    it('moves by minutes and days, and all-day events by days', () => {
      expect(moveSchedulerEvent(range, 15, 1)).toEqual({
        start: '2026-11-11T09:45',
        end: '2026-11-11T10:15',
      })
      expect(moveSchedulerEvent({ start: '2026-11-10', end: '2026-11-11' }, 0, 2)).toEqual({
        start: '2026-11-12',
        end: '2026-11-13',
      })
    })

    it('never lets the start pass the end and keeps one snap at least', () => {
      expect(resizeSchedulerEvent(range, 'end', 30, { minDuration: 15 })).toEqual({
        start: range.start,
        end: '2026-11-10T10:30',
      })
      expect(resizeSchedulerEvent(range, 'start', 30, { minDuration: 15 })).toBe(null)
      expect(resizeSchedulerEvent(range, 'start', 15, { minDuration: 15 })).toEqual({
        start: '2026-11-10T09:45',
        end: range.end,
      })
    })

    it('selects from the anchor to the end of the head slot in either direction', () => {
      expect(extendSchedulerSelection('2026-11-10T09:00', '2026-11-10T10:00', 30)).toEqual({
        start: '2026-11-10T09:00',
        end: '2026-11-10T10:30',
      })
      expect(extendSchedulerSelection('2026-11-10T09:00', '2026-11-10T08:00', 30)).toEqual({
        start: '2026-11-10T08:00',
        end: '2026-11-10T09:30',
      })
    })
  })

  describe('labels', () => {
    it('names an event with “to”, a slot with its count, and the MoreButton', () => {
      const standup = event('standup', '2026-11-10T09:30', '2026-11-10T10:00', {
        title: 'Standup',
      })
      expect(getSchedulerEventLabel(standup, 'en-US', DEFAULT_SCHEDULER_LABELS)).toBe(
        'Standup, 9:30 AM to 10:00 AM, Tuesday, November 10, 2026',
      )
      expect(
        getSchedulerSlotLabel('en-US', '2026-11-10T09:30', DEFAULT_SCHEDULER_LABELS, {
          count: 2,
          kind: 'timed',
        }),
      ).toBe('Tuesday, November 10, 9:30 AM, 2 events')
      expect(
        getSchedulerSlotLabel('en-US', '2026-11-10', DEFAULT_SCHEDULER_LABELS, {
          count: 0,
          kind: 'allDay',
        }),
      ).toBe('Tuesday, November 10, all day')
      expect(getSchedulerMoreLabel('en-US', DEFAULT_SCHEDULER_LABELS, '2026-11-10', 3)).toBe(
        '3 more events on Tuesday, November 10',
      )
    })
  })

  describe('model', () => {
    it('puts the tab stop on today’s slot holding now, else today’s first slot', () => {
      expect(getSchedulerTabStop(model({ now: '2026-11-10T09:10' as DateTimeString }), null)).toBe(
        '2026-11-10T09:00',
      )
      expect(getSchedulerTabStop(model(), null)).toBe('2026-11-10T08:00')
      expect(getSchedulerTabStop(model({ today: '2026-12-01' as DateString }), null)).toBe(
        '2026-11-08T08:00',
      )
    })

    it('gives the grid model rows, all-day cells and now', () => {
      const grid = getSchedulerGridData(model({ now: '2026-11-10T09:10' as DateTimeString }))
      expect(grid.days).toHaveLength(7)
      expect(grid.rows).toHaveLength(12)
      expect(grid.rows[0].slots).toHaveLength(7)
      expect(grid.rows[2]).toEqual(expect.objectContaining({ time: '09:00', hourStart: true }))
      expect(grid.rows[3].hourStart).toBe(false)
      expect(grid.allDay).toHaveLength(7)
      expect(grid.now?.date).toBe('2026-11-10')
      expect(grid.now?.offset).toBeCloseTo(70 / 360, 5)
    })

    it('has no days and is empty without a date', () => {
      const empty = model({ date: null, today: null })
      expect(empty.days).toHaveLength(0)
      expect(isSchedulerEmpty(empty)).toBe(true)
    })

    it('moves keys inside the grid and into the next range with Page Down', () => {
      const week = model()
      expect(getSchedulerKeyTarget(week, '2026-11-10T09:00', 'ArrowRight')).toEqual({
        slot: '2026-11-11T09:00',
      })
      expect(getSchedulerKeyTarget(week, '2026-11-10T09:00', 'ArrowDown')).toEqual({
        slot: '2026-11-10T09:30',
      })
      expect(getSchedulerKeyTarget(week, '2026-11-10T09:00', 'PageDown')).toEqual({
        slot: '2026-11-17T09:00',
        date: '2026-11-17',
      })
      expect(getSchedulerKeyTarget(model({ rtl: true }), '2026-11-10T09:00', 'ArrowRight')).toEqual(
        { slot: '2026-11-09T09:00' },
      )
    })
  })
})
