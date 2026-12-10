import { describe, expect, it, vi } from 'vitest'
import {
  EMPTY_CALENDAR_INTERACTION,
  getCalendarCellAriaProps,
  getCalendarDayState,
  getCalendarFieldValue,
  getCalendarFocusTarget,
  getCalendarFormEntries,
  getCalendarGrid,
  getCalendarGridAriaProps,
  getCalendarHeaderCellAriaProps,
  getCalendarHeading,
  getCalendarInitialMonth,
  getCalendarMonthForDate,
  getCalendarPageMonth,
  getCalendarPress,
  getCalendarSelectedDates,
  getCalendarStatusMessage,
  isCalendarFilled,
  isCalendarValueEqual,
  resolveCalendarModel,
  resolveCalendarVisibleMonth,
} from '../src/calendar'
import type { CalendarInput, CalendarInteraction } from '../src/calendar'
import type { DateString } from '../src/date'

const d = (value: string) => value as DateString

function model(input: Partial<CalendarInput> = {}, interaction: Partial<CalendarInteraction> = {}) {
  return resolveCalendarModel(
    { mode: 'single', value: null, locale: 'en-US', today: '2026-11-07', ...input },
    { ...EMPTY_CALENDAR_INTERACTION, ...interaction },
  )
}

const dates = (grid: ReturnType<typeof getCalendarGrid>) =>
  grid.weeks.map((week) => week.map((day) => day.date))

describe('calendar core', () => {
  describe('resolveCalendarModel', () => {
    it('takes the first day of the week from the locale unless firstDayOfWeek is given', () => {
      expect(model().firstDay).toBe(0)
      expect(model({ locale: 'de-DE' }).firstDay).toBe(1)
      expect(model({ locale: 'ar-EG' }).firstDay).toBe(6)
      expect(model({ locale: 'de-DE', firstDayOfWeek: 0 }).firstDay).toBe(0)
      expect(model({ firstDayOfWeek: 6 }).firstDay).toBe(6)
    })

    it.each([{ value: 7 }, { value: -1 }, { value: null }])(
      'ignores firstDayOfWeek $value',
      ({ value }) => {
        expect(model({ locale: 'de-DE', firstDayOfWeek: value }).firstDay).toBe(1)
      },
    )

    it('is right to left for an RTL locale or when the direction says so', () => {
      expect(model().rtl).toBe(false)
      expect(model({ locale: 'he-IL' }).rtl).toBe(true)
      expect(model({ rtl: true }).rtl).toBe(true)
    })

    it('starts on the month of today, or the given month', () => {
      expect(model().visibleMonth).toBe('2026-11')
      expect(model({ visibleMonth: '2027-03' }).visibleMonth).toBe('2027-03')
      expect(model({ visibleMonth: '2027-03-15' }).visibleMonth).toBe('2027-03')
      expect(model({ today: null }).visibleMonth).toBe(null)
    })

    it('keeps the visible months inside min and max', () => {
      expect(model({ min: '2027-01-10' }).visibleMonth).toBe('2027-01')
      expect(model({ max: '2026-09-15' }).visibleMonth).toBe('2026-09')
      expect(model({ max: '2026-11-15', visibleMonths: 2 }).visibleMonth).toBe('2026-10')
      expect(
        resolveCalendarVisibleMonth({
          visibleMonth: '2026-11',
          max: '2027-01-01',
          visibleMonths: 3,
        }),
      ).toBe('2026-11')
      expect(
        resolveCalendarVisibleMonth({
          visibleMonth: '2026-12',
          max: '2027-01-01',
          visibleMonths: 3,
        }),
      ).toBe('2026-11')
    })

    it('drops invalid min, max and today', () => {
      const result = model({ min: '2026-02-30', max: 'nope', today: '2026-13-01' })
      expect(result.min).toBe(null)
      expect(result.max).toBe(null)
      expect(result.today).toBe(null)
    })

    it('sorts and dedupes the selected dates and drops invalid ones', () => {
      const result = model({
        mode: 'multiple',
        value: ['2026-11-20', 'nope', '2026-11-03', '2026-11-20', '2026-02-30'],
      })
      expect(result.dates).toEqual(['2026-11-03', '2026-11-20'])
    })

    it('orders a range given backwards', () => {
      const result = model({ mode: 'range', value: { start: '2026-11-10', end: '2026-11-03' } })
      expect(result.range).toEqual({ start: '2026-11-03', end: '2026-11-10' })
      expect(result.dates).toEqual([])
    })

    it('keeps the anchor only in range mode and previews to the hovered, else focused, else anchor day', () => {
      expect(model({}, { anchor: d('2026-11-10') }).anchor).toBe(null)
      const range = { mode: 'range' as const }
      expect(model(range, { anchor: d('2026-11-10') }).previewEnd).toBe('2026-11-10')
      expect(
        model(range, { anchor: d('2026-11-10'), focusedDate: d('2026-11-12') }).previewEnd,
      ).toBe('2026-11-12')
      expect(
        model(range, {
          anchor: d('2026-11-10'),
          focusedDate: d('2026-11-12'),
          hovered: d('2026-11-14'),
        }).previewEnd,
      ).toBe('2026-11-14')
      expect(model(range).previewEnd).toBe(null)
    })

    it('merges labels with the English defaults', () => {
      const labels = model({ labels: { today: 'heute' } }).labels
      expect(labels.today).toBe('heute')
      expect(labels.selected).toBe('selected')
      expect(labels.previousMonth).toBe('Previous month')
    })

    it.each([
      {
        name: 'the day that last had focus',
        input: { value: '2026-11-20' },
        interaction: { activeDate: d('2026-11-14') },
        stop: '2026-11-14',
      },
      {
        name: 'the selected day',
        input: { value: '2026-11-20' },
        interaction: {},
        stop: '2026-11-20',
      },
      { name: 'today', input: {}, interaction: {}, stop: '2026-11-07' },
      {
        name: 'the range start',
        input: { mode: 'range' as const, value: { start: '2026-11-12', end: '2026-11-15' } },
        interaction: {},
        stop: '2026-11-12',
      },
      {
        name: 'the first enabled day when today is not visible',
        input: { visibleMonth: '2026-12', isDateDisabled: (date: string) => date === '2026-12-01' },
        interaction: {},
        stop: '2026-12-02',
      },
      {
        name: 'today when the last focused day is not visible',
        input: {},
        interaction: { activeDate: d('2026-12-14') },
        stop: '2026-11-07',
      },
      {
        name: 'the first day at min when today is before it',
        input: { min: '2026-11-10' },
        interaction: {},
        stop: '2026-11-10',
      },
    ])('gives the tab stop to $name', ({ input, interaction, stop }) => {
      expect(model(input, interaction).tabStop).toBe(stop)
    })

    it('gives no tab stop when disabled', () => {
      expect(model({ disabled: true }).tabStop).toBe(null)
    })
  })

  describe('getCalendarGrid', () => {
    it.each([
      {
        name: 'November 2026, Sunday first',
        input: {},
        weeks: 5,
        first: '2026-11-01',
        last: '2026-12-05',
      },
      {
        name: 'November 2026, Monday first',
        input: { firstDayOfWeek: 1 },
        weeks: 6,
        first: '2026-10-26',
        last: '2026-12-06',
      },
      {
        name: 'November 2026, Saturday first',
        input: { firstDayOfWeek: 6 },
        weeks: 5,
        first: '2026-10-31',
        last: '2026-12-04',
      },
      {
        name: 'February 2026, which starts on the first day of the week',
        input: { visibleMonth: '2026-02' },
        weeks: 4,
        first: '2026-02-01',
        last: '2026-02-28',
      },
      {
        name: 'February 2026, Monday first',
        input: { visibleMonth: '2026-02', firstDayOfWeek: 1 },
        weeks: 5,
        first: '2026-01-26',
        last: '2026-03-01',
      },
      {
        name: 'February 2026 with fixedWeeks',
        input: { visibleMonth: '2026-02', fixedWeeks: true },
        weeks: 6,
        first: '2026-02-01',
        last: '2026-03-14',
      },
      {
        name: 'November 2026 with fixedWeeks, Monday first',
        input: { firstDayOfWeek: 1, fixedWeeks: true },
        weeks: 6,
        first: '2026-10-26',
        last: '2026-12-06',
      },
    ])('lays out $name', ({ input, weeks, first, last }) => {
      const grid = getCalendarGrid(model(input))
      expect(grid.weeks).toHaveLength(weeks)
      expect(grid.weeks.every((week) => week.length === 7)).toBe(true)
      expect(grid.weeks[0][0].date).toBe(first)
      expect(grid.weeks[weeks - 1][6].date).toBe(last)
    })

    it('marks outside days and labels the month', () => {
      const grid = getCalendarGrid(model())
      expect(grid.month).toBe('2026-11')
      expect(grid.label).toBe('November 2026')
      expect(grid.weeks[0].every((day) => !day.outsideMonth)).toBe(true)
      expect(grid.weeks[4].map((day) => day.outsideMonth)).toEqual([
        false,
        false,
        true,
        true,
        true,
        true,
        true,
      ])
      expect(grid.weeks[4][2].hidden).toBe(false)
    })

    it('lists the weekdays from the first day of the week', () => {
      const grid = getCalendarGrid(model({ firstDayOfWeek: 1 }))
      expect(grid.weekdays.map((weekday) => weekday.index)).toEqual([1, 2, 3, 4, 5, 6, 0])
      expect(grid.weekdays[0]).toEqual({ index: 1, long: 'Monday', short: 'Mon', narrow: 'M' })
    })

    it('renders the day numbers in the locale digits', () => {
      const grid = getCalendarGrid(model({ locale: 'ar-EG' }))
      const day = grid.weeks.flat().find((entry) => entry.date === '2026-11-07')
      expect(day?.day).toBe('٧')
    })

    it('hides the outside days another visible month shows', () => {
      const result = model({ visibleMonths: 2 })
      const november = getCalendarGrid(result, 0)
      const december = getCalendarGrid(result, 1)
      expect(december.month).toBe('2026-12')
      const novemberLast = november.weeks[4]
      expect(novemberLast[2]).toMatchObject({
        date: '2026-12-01',
        outsideMonth: true,
        hidden: true,
      })
      expect(december.weeks[0][0]).toMatchObject({
        date: '2026-11-29',
        outsideMonth: true,
        hidden: true,
      })
      const lastWeek = december.weeks[december.weeks.length - 1]
      expect(lastWeek[6]).toMatchObject({ date: '2027-01-02', outsideMonth: true, hidden: false })
    })

    it('is empty while the month is unknown', () => {
      const grid = getCalendarGrid(model({ today: null }))
      expect(grid.weeks).toEqual([])
      expect(grid.month).toBe('')
      expect(grid.weekdays).toHaveLength(7)
    })

    it('names the heading of each visible month', () => {
      const result = model({ visibleMonths: 2 })
      expect(getCalendarHeading(result)).toBe('November 2026')
      expect(getCalendarHeading(result, 1)).toBe('December 2026')
      expect(getCalendarHeading(model({ today: null }))).toBe('')
    })

    it('starts the grid of Nov 2026 in he-IL on Sunday', () => {
      expect(dates(getCalendarGrid(model({ locale: 'he-IL' })))[0][0]).toBe('2026-11-01')
    })
  })

  describe('getCalendarFocusTarget', () => {
    const from = d('2026-11-11')

    it.each([
      { key: 'ArrowRight', shift: false, to: '2026-11-12' },
      { key: 'ArrowLeft', shift: false, to: '2026-11-10' },
      { key: 'ArrowDown', shift: false, to: '2026-11-18' },
      { key: 'ArrowUp', shift: false, to: '2026-11-04' },
      { key: 'Home', shift: false, to: '2026-11-08' },
      { key: 'End', shift: false, to: '2026-11-14' },
      { key: 'PageDown', shift: false, to: '2026-12-11' },
      { key: 'PageUp', shift: false, to: '2026-10-11' },
      { key: 'PageDown', shift: true, to: '2027-11-11' },
      { key: 'PageUp', shift: true, to: '2025-11-11' },
    ])('moves $key (Shift: $shift) from 2026-11-11 to $to', ({ key, shift, to }) => {
      expect(getCalendarFocusTarget(model(), from, key, shift)).toBe(to)
    })

    it.each([
      { name: 'Monday first', input: { firstDayOfWeek: 1 }, home: '2026-11-09', end: '2026-11-15' },
      {
        name: 'Saturday first',
        input: { firstDayOfWeek: 6 },
        home: '2026-11-07',
        end: '2026-11-13',
      },
      {
        name: 'ar-EG, right to left',
        input: { locale: 'ar-EG' },
        home: '2026-11-07',
        end: '2026-11-13',
      },
    ])('goes to the week edges with Home and End, $name', ({ input, home, end }) => {
      expect(getCalendarFocusTarget(model(input), from, 'Home')).toBe(home)
      expect(getCalendarFocusTarget(model(input), from, 'End')).toBe(end)
    })

    it('swaps ArrowLeft and ArrowRight in right to left', () => {
      expect(getCalendarFocusTarget(model({ rtl: true }), from, 'ArrowLeft')).toBe('2026-11-12')
      expect(getCalendarFocusTarget(model({ rtl: true }), from, 'ArrowRight')).toBe('2026-11-10')
      expect(getCalendarFocusTarget(model({ locale: 'he-IL' }), from, 'ArrowLeft')).toBe(
        '2026-11-12',
      )
      expect(getCalendarFocusTarget(model({ rtl: true }), from, 'ArrowUp')).toBe('2026-11-04')
    })

    it.each([
      { from: '2026-01-31', key: 'PageDown', shift: false, to: '2026-02-28' },
      { from: '2028-01-31', key: 'PageDown', shift: false, to: '2028-02-29' },
      { from: '2026-03-31', key: 'PageUp', shift: false, to: '2026-02-28' },
      { from: '2028-02-29', key: 'PageDown', shift: true, to: '2029-02-28' },
      { from: '2028-02-29', key: 'PageUp', shift: true, to: '2027-02-28' },
    ])('clamps $key from $from to $to', ({ from: start, key, shift, to }) => {
      expect(getCalendarFocusTarget(model(), d(start), key, shift)).toBe(to)
    })

    it('stays when Home or End is already at the edge', () => {
      expect(getCalendarFocusTarget(model(), d('2026-11-08'), 'Home')).toBe(null)
      expect(getCalendarFocusTarget(model(), d('2026-11-14'), 'End')).toBe(null)
    })

    it('ignores other keys', () => {
      expect(getCalendarFocusTarget(model(), from, 'Enter')).toBe(null)
      expect(getCalendarFocusTarget(model(), from, 'a')).toBe(null)
    })

    it('clamps to min and max and stays at a bound', () => {
      const bounded = model({ min: '2026-11-05', max: '2026-11-25' })
      expect(getCalendarFocusTarget(bounded, d('2026-11-08'), 'ArrowUp')).toBe('2026-11-05')
      expect(getCalendarFocusTarget(bounded, d('2026-11-05'), 'ArrowLeft')).toBe(null)
      expect(getCalendarFocusTarget(bounded, d('2026-11-22'), 'ArrowDown')).toBe('2026-11-25')
      expect(getCalendarFocusTarget(bounded, d('2026-11-25'), 'PageDown')).toBe(null)
      expect(getCalendarFocusTarget(bounded, d('2026-11-20'), 'PageUp')).toBe('2026-11-05')
    })

    it('skips disabled days in the direction of the move', () => {
      const result = model({
        isDateDisabled: (date) => date === '2026-11-12' || date === '2026-11-18',
      })
      expect(getCalendarFocusTarget(result, from, 'ArrowRight')).toBe('2026-11-13')
      expect(getCalendarFocusTarget(result, d('2026-11-13'), 'ArrowLeft')).toBe('2026-11-11')
      expect(getCalendarFocusTarget(result, from, 'ArrowDown')).toBe('2026-11-19')
    })

    it('searches toward the start of a Home move past disabled days', () => {
      const result = model({ isDateDisabled: (date) => date === '2026-11-08' })
      expect(getCalendarFocusTarget(result, from, 'Home')).toBe('2026-11-09')
    })

    it('does not skip an unavailable day', () => {
      const result = model({ isDateUnavailable: (date) => date === '2026-11-12' })
      expect(getCalendarFocusTarget(result, from, 'ArrowRight')).toBe('2026-11-12')
    })

    it('falls back toward the start of a page move when nothing ahead is enabled', () => {
      const result = model({ max: '2026-11-25', isDateDisabled: (date) => date === '2026-11-25' })
      expect(getCalendarFocusTarget(result, d('2026-11-20'), 'PageDown')).toBe('2026-11-24')
    })

    it('finds nothing when every day is disabled', () => {
      expect(getCalendarFocusTarget(model({ disabled: true }), from, 'ArrowRight')).toBe(null)
    })

    it('stops at 0001-01-01', () => {
      expect(getCalendarFocusTarget(model(), d('0001-01-01'), 'ArrowLeft')).toBe(null)
      expect(getCalendarFocusTarget(model(), d('0001-01-15'), 'PageUp')).toBe('0001-01-01')
    })
  })

  describe('getCalendarMonthForDate', () => {
    it('moves the window as little as possible', () => {
      const result = model({ visibleMonths: 2 })
      expect(getCalendarMonthForDate(result, '2026-12-20')).toBe('2026-11')
      expect(getCalendarMonthForDate(result, '2027-01-01')).toBe('2026-12')
      expect(getCalendarMonthForDate(result, '2026-10-31')).toBe('2026-10')
    })
  })

  describe('getCalendarPageMonth', () => {
    it('pages one month', () => {
      expect(getCalendarPageMonth(model(), 1)).toBe('2026-12')
      expect(getCalendarPageMonth(model(), -1)).toBe('2026-10')
    })

    it('returns null at min and max', () => {
      expect(getCalendarPageMonth(model({ max: '2026-11-30' }), 1)).toBe(null)
      expect(getCalendarPageMonth(model({ min: '2026-11-01' }), -1)).toBe(null)
      expect(getCalendarPageMonth(model({ max: '2026-12-01' }), 1)).toBe('2026-12')
    })

    it('pages by the visible months, or by one with pageBehavior single', () => {
      expect(getCalendarPageMonth(model({ visibleMonths: 2 }), 1)).toBe('2027-01')
      expect(getCalendarPageMonth(model({ visibleMonths: 2 }), -1)).toBe('2026-09')
      expect(getCalendarPageMonth(model({ visibleMonths: 2, pageBehavior: 'single' }), 1)).toBe(
        '2026-12',
      )
    })

    it('stops the window at the bounds with several visible months', () => {
      expect(getCalendarPageMonth(model({ visibleMonths: 2, max: '2027-01-15' }), 1)).toBe(
        '2026-12',
      )
      expect(
        getCalendarPageMonth(
          model({ visibleMonths: 2, visibleMonth: '2026-12', max: '2027-01-15' }),
          1,
        ),
      ).toBe(null)
      expect(
        getCalendarPageMonth(
          model({ visibleMonths: 2, visibleMonth: '2027-01', min: '2026-12-05' }),
          -1,
        ),
      ).toBe('2026-12')
    })

    it('returns null while the month is unknown', () => {
      expect(getCalendarPageMonth(model({ today: null }), 1)).toBe(null)
    })
  })

  describe('getCalendarPress', () => {
    it('selects a day, and deselects the selected one', () => {
      expect(getCalendarPress(model(), d('2026-11-09'))).toEqual({
        commit: true,
        value: '2026-11-09',
        anchor: null,
      })
      expect(getCalendarPress(model({ value: '2026-11-09' }), d('2026-11-09'))).toEqual({
        commit: true,
        value: null,
        anchor: null,
      })
    })

    it('keeps the selected day with disallowEmptySelection', () => {
      expect(
        getCalendarPress(
          model({ value: '2026-11-09', disallowEmptySelection: true }),
          d('2026-11-09'),
        ),
      ).toBe(null)
    })

    it.each([
      { name: 'readOnly', input: { readOnly: true } },
      { name: 'disabled', input: { disabled: true } },
      { name: 'before min', input: { min: '2026-11-10' } },
      { name: 'after max', input: { max: '2026-11-08' } },
      {
        name: 'isDateDisabled',
        input: { isDateDisabled: (date: string) => date === '2026-11-09' },
      },
      {
        name: 'isDateUnavailable',
        input: { isDateUnavailable: (date: string) => date === '2026-11-09' },
      },
    ])('does nothing when $name', ({ input }) => {
      expect(getCalendarPress(model(input), d('2026-11-09'))).toBe(null)
    })

    it('toggles in multiple mode, ascending', () => {
      const multiple = { mode: 'multiple' as const, value: ['2026-11-20'] }
      expect(getCalendarPress(model(multiple), d('2026-11-03'))?.value).toEqual([
        '2026-11-03',
        '2026-11-20',
      ])
      expect(getCalendarPress(model(multiple), d('2026-11-20'))?.value).toEqual([])
    })

    it('respects maxSelected and disallowEmptySelection in multiple mode', () => {
      const full = {
        mode: 'multiple' as const,
        value: ['2026-11-03', '2026-11-04'],
        maxSelected: 2,
      }
      expect(getCalendarPress(model(full), d('2026-11-05'))).toBe(null)
      expect(getCalendarPress(model(full), d('2026-11-03'))?.value).toEqual(['2026-11-04'])
      const last = {
        mode: 'multiple' as const,
        value: ['2026-11-03'],
        disallowEmptySelection: true,
      }
      expect(getCalendarPress(model(last), d('2026-11-03'))).toBe(null)
    })

    it('sets the anchor on the first press of a range and commits ordered on the second', () => {
      expect(getCalendarPress(model({ mode: 'range' }), d('2026-11-10'))).toEqual({
        commit: false,
        anchor: '2026-11-10',
      })
      const anchored = model({ mode: 'range' }, { anchor: d('2026-11-10') })
      expect(getCalendarPress(anchored, d('2026-11-05'))).toEqual({
        commit: true,
        value: { start: '2026-11-05', end: '2026-11-10' },
        anchor: null,
      })
      expect(getCalendarPress(anchored, d('2026-11-12'))?.value).toEqual({
        start: '2026-11-10',
        end: '2026-11-12',
      })
      expect(getCalendarPress(anchored, d('2026-11-10'))?.value).toEqual({
        start: '2026-11-10',
        end: '2026-11-10',
      })
    })

    it('hands the anchor to isDateUnavailable', () => {
      const isDateUnavailable = vi.fn(
        (date: string, anchor: string | null) => anchor != null && date > '2026-11-13',
      )
      expect(
        getCalendarPress(model({ mode: 'range', isDateUnavailable }), d('2026-11-15')),
      ).not.toBe(null)
      expect(isDateUnavailable).toHaveBeenLastCalledWith('2026-11-15', null)
      const anchored = model({ mode: 'range', isDateUnavailable }, { anchor: d('2026-11-10') })
      expect(getCalendarPress(anchored, d('2026-11-15'))).toBe(null)
      expect(isDateUnavailable).toHaveBeenLastCalledWith('2026-11-15', '2026-11-10')
    })
  })

  describe('day state and ARIA', () => {
    it('names a day with the full date and its state', () => {
      expect(getCalendarDayState(model({ value: '2026-11-07' }), d('2026-11-07')).label).toBe(
        'Saturday, November 7, 2026, today, selected',
      )
      expect(
        getCalendarDayState(model({ isDateUnavailable: () => true }), d('2026-11-09')).label,
      ).toBe('Monday, November 9, 2026, unavailable')
    })

    it('flags the ends and the inside of a committed range', () => {
      const result = model({ mode: 'range', value: { start: '2026-11-03', end: '2026-11-06' } })
      const state = (date: string) => getCalendarDayState(result, d(date), '2026-11')
      expect(state('2026-11-03')).toMatchObject({
        rangeStart: true,
        inRange: false,
        selected: true,
      })
      expect(state('2026-11-04')).toMatchObject({ inRange: true, selected: true })
      expect(state('2026-11-06')).toMatchObject({ rangeEnd: true, inRange: false, selected: true })
      expect(state('2026-11-07')).toMatchObject({ selected: false, inRange: false })
    })

    it('flags the pending range from the anchor to the preview end, either way', () => {
      const result = model({ mode: 'range' }, { anchor: d('2026-11-10'), hovered: d('2026-11-07') })
      const state = (date: string) => getCalendarDayState(result, d(date))
      expect(state('2026-11-07')).toMatchObject({ preview: true, previewStart: true })
      expect(state('2026-11-08')).toMatchObject({
        preview: true,
        previewStart: false,
        previewEnd: false,
      })
      expect(state('2026-11-10')).toMatchObject({ preview: true, previewEnd: true })
      expect(state('2026-11-11').preview).toBe(false)
      expect(state('2026-11-08').selected).toBe(false)
    })

    it('hides an outside day another visible month shows and gives it no tab stop', () => {
      const result = model({ visibleMonths: 2 }, { activeDate: d('2026-12-01') })
      expect(result.tabStop).toBe('2026-12-01')
      expect(getCalendarDayState(result, d('2026-12-01'), '2026-11')).toMatchObject({
        hidden: true,
        tabStop: false,
      })
      expect(getCalendarDayState(result, d('2026-12-01'), '2026-12')).toMatchObject({
        hidden: false,
        tabStop: true,
      })
    })

    it('C-ARIA-8, C-ARIA-9, C-ARIA-10: sets the cell attributes from the state', () => {
      const result = model({ value: '2026-11-09', isDateDisabled: (date) => date === '2026-11-12' })
      const props = (date: string, month = '2026-11') =>
        getCalendarCellAriaProps(getCalendarDayState(result, d(date), month))
      expect(props('2026-11-09')).toMatchObject({
        role: 'gridcell',
        'aria-selected': true,
        tabIndex: 0,
        'data-value': '2026-11-09',
      })
      expect(props('2026-11-10')).toMatchObject({ 'aria-selected': false, tabIndex: -1 })
      expect(props('2026-11-12')['aria-selected']).toBe(undefined)
      expect(props('2026-11-12')['aria-disabled']).toBe(true)
      expect(props('2026-11-07')['aria-current']).toBe('date')
      // Today's outside-month duplicate in the October grid.
      expect(props('2026-11-07', '2026-10')['aria-current']).toBe(undefined)
    })

    it('names the grid and the header cells', () => {
      expect(getCalendarGridAriaProps(model({ mode: 'multiple' }), 'h', 'November 2026')).toEqual({
        role: 'grid',
        'aria-labelledby': 'h',
        'aria-label': 'November 2026',
        'aria-multiselectable': true,
        'aria-readonly': undefined,
        'aria-disabled': undefined,
      })
      expect(getCalendarGridAriaProps(model(), 'h')['aria-multiselectable']).toBe(undefined)
      expect(getCalendarHeaderCellAriaProps('de-DE', 1)).toEqual({
        scope: 'col',
        abbr: 'Montag',
        'aria-label': 'Montag',
      })
    })
  })

  describe('range status messages', () => {
    it('words the start, the commit and the cancel', () => {
      const result = model({ mode: 'range' })
      expect(getCalendarStatusMessage(result, { type: 'start', date: d('2026-11-07') })).toBe(
        'From Saturday, November 7, 2026, choose the end date',
      )
      expect(
        getCalendarStatusMessage(result, {
          type: 'commit',
          value: { start: d('2026-11-07'), end: d('2026-11-09') },
        }),
      ).toBe('Saturday, November 7, 2026 to Monday, November 9, 2026 selected')
      expect(getCalendarStatusMessage(result, { type: 'cancel' })).toBe('Range selection canceled')
    })
  })

  describe('values and forms', () => {
    it('reads the selected dates of each mode', () => {
      expect(getCalendarSelectedDates('single', '2026-11-07')).toEqual(['2026-11-07'])
      expect(getCalendarSelectedDates('single', null)).toEqual([])
      expect(getCalendarSelectedDates('range', { start: '2026-11-09', end: '2026-11-07' })).toEqual(
        ['2026-11-07', '2026-11-09'],
      )
      expect(getCalendarSelectedDates('range', { start: '2026-11-09' })).toEqual([])
    })

    it('gives the Field value and the filled flag', () => {
      expect(getCalendarFieldValue('multiple', ['2026-11-09', '2026-11-07'])).toBe(
        '2026-11-07,2026-11-09',
      )
      expect(getCalendarFieldValue('range', { start: '2026-11-02', end: '2026-11-06' })).toBe(
        '2026-11-02/2026-11-06',
      )
      expect(isCalendarFilled('multiple', [])).toBe(false)
      expect(isCalendarFilled('range', { start: '2026-11-02', end: '2026-11-06' })).toBe(true)
      expect(
        isCalendarValueEqual(
          'multiple',
          ['2026-11-09', '2026-11-07'],
          ['2026-11-07', '2026-11-09'],
        ),
      ).toBe(true)
    })

    it('starts on defaultVisibleMonth, else the month of the selection', () => {
      expect(getCalendarInitialMonth('single', '2027-03-15')).toBe('2027-03')
      expect(getCalendarInitialMonth('single', '2027-03-15', '2026-11-20')).toBe('2026-11')
      expect(getCalendarInitialMonth('multiple', ['2027-05-01', '2027-03-15'])).toBe('2027-03')
      expect(getCalendarInitialMonth('single', null)).toBe(null)
    })

    it('builds the form entries of each mode', () => {
      expect(getCalendarFormEntries('single', '2026-11-07', 'day')).toEqual([
        { key: '2026-11-07', name: 'day', value: '2026-11-07' },
      ])
      expect(getCalendarFormEntries('multiple', ['2026-11-09', '2026-11-07'], 'days')).toEqual([
        { key: '2026-11-07', name: 'days', value: '2026-11-07' },
        { key: '2026-11-09', name: 'days', value: '2026-11-09' },
      ])
      expect(
        getCalendarFormEntries('range', { start: '2026-11-02', end: '2026-11-06' }, 'stay'),
      ).toEqual([
        { key: 'start', name: 'stay-start', value: '2026-11-02' },
        { key: 'end', name: 'stay-end', value: '2026-11-06' },
      ])
      expect(getCalendarFormEntries('single', '2026-11-07', undefined)).toEqual([])
      expect(getCalendarFormEntries('single', null, 'day')).toEqual([])
    })
  })
})
