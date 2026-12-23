import { describe, expect, it } from 'vitest'
import {
  DEFAULT_CALENDAR_HEATMAP_LABELS,
  getCalendarHeatmapActiveDay,
  getCalendarHeatmapCalendarKey,
  getCalendarHeatmapCellAttributes,
  getCalendarHeatmapDayState,
  getCalendarHeatmapGridLabel,
  getCalendarHeatmapInvalidKeys,
  getCalendarHeatmapLabels,
  getCalendarHeatmapLayout,
  getCalendarHeatmapLegend,
  getCalendarHeatmapLevel,
  getCalendarHeatmapMonthHeaderAttributes,
  getCalendarHeatmapRange,
  getCalendarHeatmapRootState,
  getCalendarHeatmapWeekdayHeaderAttributes,
  getDefaultCalendarHeatmapLevel,
  isCalendarHeatmapRangeInverted,
  resolveCalendarHeatmapModel,
} from '../src/calendar-heatmap'
import type { CalendarHeatmapInput } from '../src/calendar-heatmap'
import { getCalendarFocusTarget } from '../src/calendar'
import type { DateString } from '../src/date'

const model = (input: Partial<CalendarHeatmapInput> = {}, interaction?: object) =>
  resolveCalendarHeatmapModel(
    { locale: 'en-US', start: '2026-03-01', end: '2026-03-31', ...input },
    interaction as never,
  )

describe('getCalendarHeatmapRange', () => {
  it.each([
    {
      name: 'both given',
      start: '2026-01-05',
      end: '2026-02-10',
      today: null,
      expected: { start: '2026-01-05', end: '2026-02-10' },
    },
    {
      name: 'end defaults to today',
      start: '2026-01-05',
      end: null,
      today: '2026-02-10',
      expected: { start: '2026-01-05', end: '2026-02-10' },
    },
    {
      name: 'start defaults to a year back plus a day',
      start: null,
      end: '2026-12-13',
      today: null,
      expected: { start: '2025-12-14', end: '2026-12-13' },
    },
    {
      name: 'a leap day end',
      start: null,
      end: '2024-02-29',
      today: null,
      expected: { start: '2023-03-01', end: '2024-02-29' },
    },
    { name: 'nothing known before mount', start: null, end: null, today: null, expected: null },
    {
      name: 'an inverted range',
      start: '2026-03-01',
      end: '2026-02-01',
      today: null,
      expected: null,
    },
  ])('$name', ({ start, end, today, expected }) => {
    expect(getCalendarHeatmapRange(start, end, today)).toEqual(expected)
  })

  it('tells an inverted range apart from a missing one', () => {
    expect(isCalendarHeatmapRangeInverted('2026-03-01', '2026-02-01')).toBe(true)
    expect(isCalendarHeatmapRangeInverted('2026-02-01', '2026-02-01')).toBe(false)
    expect(isCalendarHeatmapRangeInverted(undefined, '2026-02-01')).toBe(false)
  })
})

describe('levels', () => {
  it.each([
    { value: 0, expected: 0 },
    { value: -3, expected: 0 },
    { value: 1, expected: 1 },
    { value: 2, expected: 1 },
    { value: 3, expected: 2 },
    { value: 5, expected: 3 },
    { value: 7, expected: 3 },
    { value: 8, expected: 4 },
    { value: 10, expected: 4 },
    { value: 25, expected: 4 },
  ])('maps $value to level $expected of 5 under a maximum of 10', ({ value, expected }) => {
    expect(getDefaultCalendarHeatmapLevel(value, 10, 5)).toBe(expected)
  })

  it('maps every day of equal data to the top level, never NaN', () => {
    expect(getDefaultCalendarHeatmapLevel(4, 4, 5)).toBe(4)
    expect(getDefaultCalendarHeatmapLevel(0, 0, 5)).toBe(0)
  })

  it('rounds and clamps getLevel and tells when it was outside', () => {
    expect(getCalendarHeatmapLevel(3, 10, 5, () => 2.4)).toEqual({ level: 2, clamped: false })
    expect(getCalendarHeatmapLevel(3, 10, 5, () => 9)).toEqual({ level: 4, clamped: true })
    expect(getCalendarHeatmapLevel(3, 10, 5, () => -1)).toEqual({ level: 0, clamped: true })
  })

  it('gives getLevel the range maximum and the level count', () => {
    const calls: unknown[] = []
    const heatmap = model({
      data: { '2026-03-02': 4, '2026-03-03': 9, '2026-04-01': 50 },
      levels: 3,
      getLevel: (value, context) => {
        calls.push([value, context])
        return 1
      },
    })
    expect(getCalendarHeatmapDayState(heatmap, '2026-03-02').level).toBe(1)
    expect(calls[0]).toEqual([4, { max: 9, levels: 3 }])
  })

  it('reads fewer than 2 levels as 2', () => {
    expect(model({ levels: 1 }).levels).toBe(2)
    expect(model({ levels: Number.NaN }).levels).toBe(2)
  })
})

describe('data', () => {
  it('lists keys that are not dates and values that are not finite', () => {
    expect(
      getCalendarHeatmapInvalidKeys({
        '2026-03-01': 1,
        '2026-3-1': 2,
        nope: 3,
        '2026-03-02': Number.NaN,
        '2026-03-03': Infinity,
      }),
    ).toEqual(['2026-3-1', 'nope', '2026-03-02', '2026-03-03'])
  })

  it('counts the maximum and the total inside the range only', () => {
    const heatmap = model({ data: { '2026-02-28': 100, '2026-03-01': 2, '2026-03-31': 3 } })
    expect(getCalendarHeatmapRootState(heatmap)).toMatchObject({
      start: '2026-03-01',
      end: '2026-03-31',
      max: 3,
      total: 5,
      levels: 5,
    })
  })
})

describe('getCalendarHeatmapLayout', () => {
  it('puts the weeks in columns from the first day of the week, padding outside the range', () => {
    // 2026-03-01 is a Sunday; en-US weeks start on Sunday.
    const layout = getCalendarHeatmapLayout(model({ start: '2026-03-03', end: '2026-03-20' }))
    expect(layout.weeks.map((week) => week.start)).toEqual([
      '2026-03-01',
      '2026-03-08',
      '2026-03-15',
    ])
    expect(layout.weeks[0].days.map((day) => day.padding)).toEqual([
      true,
      true,
      false,
      false,
      false,
      false,
      false,
    ])
    expect(layout.weeks[2].days.at(-1)).toEqual({ date: '2026-03-21', weekday: 6, padding: true })
  })

  it('starts the week on firstDayOfWeek', () => {
    const layout = getCalendarHeatmapLayout(model({ firstDayOfWeek: 1 }))
    expect(layout.weeks[0].start).toBe('2026-02-23')
    expect(layout.weekdays.map((day) => day.short)).toEqual([
      'Mon',
      'Tue',
      'Wed',
      'Thu',
      'Fri',
      'Sat',
      'Sun',
    ])
    expect(layout.weekdays.find((day) => day.weekday === 6)?.weekend).toBe(true)
  })

  it('makes one horizontal row per weekday and one vertical row per week', () => {
    const horizontal = getCalendarHeatmapLayout(model())
    expect(horizontal.rows).toHaveLength(7)
    expect(horizontal.rows[1].weekday?.long).toBe('Monday')
    expect(horizontal.rows[1].days.map((day) => day.date)).toEqual(
      horizontal.weeks.map((week) => week.days[1].date),
    )
    const vertical = getCalendarHeatmapLayout(model({ orientation: 'vertical' }))
    expect(vertical.rows).toHaveLength(vertical.weeks.length)
    expect(vertical.rows[0].month?.month).toBe('2026-03')
    expect(vertical.rows[1].month).toBe(null)
  })

  it('gives a week to the month of its first day inside the range, every month with a week a header', () => {
    // Weeks start on Sunday: 2026-02-01, 08, 15, 22, 03-01, ...
    const layout = getCalendarHeatmapLayout(model({ start: '2026-01-30', end: '2026-03-10' }))
    expect(layout.months.map(({ month, start, span }) => ({ month, start, span }))).toEqual([
      { month: '2026-01', start: 0, span: 1 },
      { month: '2026-02', start: 1, span: 4 },
      { month: '2026-03', start: 5, span: 2 },
    ])
    expect(layout.months[1]).toMatchObject({ short: 'Feb', long: 'February' })
  })

  it('names the months with their year when the range spans years', () => {
    const layout = getCalendarHeatmapLayout(model({ start: '2025-12-14', end: '2026-12-13' }))
    expect(layout.months[0].long).toBe('December 2025')
    expect(layout.months.at(-1)?.long).toBe('December 2026')
    expect(layout.months).toHaveLength(13)
  })

  it('renders a range of one week and no weeks before the range is known', () => {
    expect(
      getCalendarHeatmapLayout(model({ start: '2026-03-02', end: '2026-03-04' })).weeks,
    ).toHaveLength(1)
    const unknown = getCalendarHeatmapLayout(model({ start: null, end: null }))
    expect(unknown.weeks).toEqual([])
    expect(unknown.months).toEqual([])
    expect(unknown.rows.every((row) => row.days.length === 0)).toBe(true)
  })
})

describe('days', () => {
  const data = { '2026-03-03': 12, '2026-03-04': 0 }

  it('names a day by its value first, then the full date, then today and selected', () => {
    const heatmap = model({
      data,
      today: '2026-03-03',
      selectionMode: 'single',
      value: '2026-03-03',
    })
    expect(getCalendarHeatmapDayState(heatmap, '2026-03-03').text).toBe(
      '12 on Tuesday, March 3, 2026, today, selected',
    )
    expect(getCalendarHeatmapDayState(heatmap, '2026-03-04').text).toBe(
      '0 on Wednesday, March 4, 2026',
    )
    expect(getCalendarHeatmapDayState(heatmap, '2026-03-05').text).toBe(
      'No data on Thursday, March 5, 2026',
    )
  })

  it("uses getAriaValueText and the labels' templates", () => {
    const heatmap = model({
      data,
      getAriaValueText: (value) => `${value} contributions`,
      labels: { cell: '{value} on {date}.', empty: 'Nothing on {date}.' },
    })
    expect(getCalendarHeatmapDayState(heatmap, '2026-03-03').text).toBe(
      '12 contributions on Tuesday, March 3, 2026.',
    )
    expect(getCalendarHeatmapDayState(heatmap, '2026-03-05').text).toBe(
      'Nothing on Thursday, March 5, 2026.',
    )
  })

  it('writes the gridcell attributes: tab stop, name, level, no aria-selected without selection', () => {
    const heatmap = model({ data, today: '2026-03-03' })
    const attrs = getCalendarHeatmapCellAttributes(
      heatmap,
      getCalendarHeatmapDayState(heatmap, '2026-03-03'),
    )
    expect(attrs).toMatchObject({
      role: 'gridcell',
      tabindex: '0',
      'aria-label': '12 on Tuesday, March 3, 2026, today',
      'aria-current': 'date',
      'data-date': '2026-03-03',
      'data-level': '4',
      'data-today': '',
      style: '--calendar-heatmap-level: 4',
    })
    expect(attrs['aria-selected']).toBeUndefined()
    const empty = getCalendarHeatmapCellAttributes(
      heatmap,
      getCalendarHeatmapDayState(heatmap, '2026-03-05'),
    )
    expect(empty).toMatchObject({ tabindex: '-1', 'data-level': '0', 'data-empty': '' })
  })

  it('writes a padding cell without tab index, name, level or aria-selected', () => {
    const heatmap = model({ start: '2026-03-03', selectionMode: 'single' })
    const attrs = getCalendarHeatmapCellAttributes(
      heatmap,
      getCalendarHeatmapDayState(heatmap, '2026-03-01'),
    )
    expect(attrs.tabindex).toBeUndefined()
    expect(attrs['aria-label']).toBeUndefined()
    expect(attrs['aria-selected']).toBeUndefined()
    expect(attrs['data-level']).toBeUndefined()
    expect(attrs['data-padding']).toBe('')
  })

  it('writes explicit aria-selected on every day with selection', () => {
    const heatmap = model({
      selectionMode: 'range',
      value: { start: '2026-03-03', end: '2026-03-05' },
    })
    const state = (date: DateString) => getCalendarHeatmapDayState(heatmap, date)
    expect(getCalendarHeatmapCellAttributes(heatmap, state('2026-03-04'))['aria-selected']).toBe(
      'true',
    )
    expect(getCalendarHeatmapCellAttributes(heatmap, state('2026-03-09'))['aria-selected']).toBe(
      'false',
    )
    expect(state('2026-03-03')).toMatchObject({ rangeStart: true, selected: true })
    expect(state('2026-03-04')).toMatchObject({ inRange: true })
    expect(state('2026-03-05')).toMatchObject({ rangeEnd: true })
  })

  it('gives ActiveDay the date, value, level and text, and nothing outside the range', () => {
    const heatmap = model({ data })
    expect(getCalendarHeatmapActiveDay(heatmap, '2026-03-03')).toEqual({
      date: '2026-03-03',
      value: 12,
      level: 4,
      text: '12 on Tuesday, March 3, 2026',
    })
    expect(getCalendarHeatmapActiveDay(heatmap, '2026-04-01')).toBe(null)
    expect(getCalendarHeatmapActiveDay(heatmap, null)).toBe(null)
  })
})

describe('the tab stop', () => {
  it.each([
    { name: 'the range end by default', input: {}, interaction: undefined, expected: '2026-03-31' },
    {
      name: 'today in the range',
      input: { today: '2026-03-10' },
      interaction: undefined,
      expected: '2026-03-10',
    },
    {
      name: 'not today outside the range',
      input: { today: '2026-05-10' },
      interaction: undefined,
      expected: '2026-03-31',
    },
    {
      name: 'the selected day',
      input: { today: '2026-03-10', selectionMode: 'single', value: '2026-03-12' },
      interaction: undefined,
      expected: '2026-03-12',
    },
    {
      name: "a range's end",
      input: { selectionMode: 'range', value: { start: '2026-03-02', end: '2026-03-06' } },
      interaction: undefined,
      expected: '2026-03-06',
    },
    {
      name: 'the last focused day',
      input: { today: '2026-03-10' },
      interaction: {
        activeDate: '2026-03-20',
        anchor: null,
        hovered: null,
        focusedDate: null,
        status: '',
      },
      expected: '2026-03-20',
    },
  ] as const)('is $name', ({ input, interaction, expected }) => {
    expect(model(input as never, interaction).tabStop).toBe(expected)
  })
})

describe('headers and the grid', () => {
  it('scopes and spans a month header by orientation, with the long name', () => {
    const horizontal = model({ start: '2026-01-30', end: '2026-03-10' })
    expect(getCalendarHeatmapMonthHeaderAttributes(horizontal, '2026-02')).toEqual({
      scope: 'col',
      colspan: '4',
      rowspan: undefined,
      abbr: 'February',
      'aria-label': 'February',
      'data-month': '2026-02',
    })
    const vertical = model({ start: '2026-01-30', end: '2026-03-10', orientation: 'vertical' })
    expect(getCalendarHeatmapMonthHeaderAttributes(vertical, '2026-02')).toMatchObject({
      scope: 'row',
      colspan: undefined,
      rowspan: '4',
    })
  })

  it('scopes a weekday header by orientation, with the long name and the weekend', () => {
    expect(getCalendarHeatmapWeekdayHeaderAttributes(model(), 0)).toEqual({
      scope: 'row',
      abbr: 'Sunday',
      'aria-label': 'Sunday',
      'data-weekday': '0',
      'data-weekend': '',
    })
    expect(
      getCalendarHeatmapWeekdayHeaderAttributes(model({ orientation: 'vertical' }), 3),
    ).toMatchObject({
      scope: 'col',
      'data-weekend': undefined,
    })
  })

  it('names the grid with the range, and without one before it is known', () => {
    expect(getCalendarHeatmapGridLabel(model())).toBe('Activity, March 1 – 31, 2026')
    expect(getCalendarHeatmapGridLabel(model({ start: null, end: null }))).toBe('Activity')
  })
})

describe('the legend', () => {
  it('bounds each level by the integer values it covers under the default mapping', () => {
    const heatmap = model({ data: { '2026-03-02': 10, '2026-03-03': 1 } })
    expect(
      getCalendarHeatmapLegend(heatmap).map(({ level, min, max, text }) => ({
        level,
        min,
        max,
        text,
      })),
    ).toEqual([
      { level: 0, min: null, max: 0, text: 'None' },
      { level: 1, min: 1, max: 2, text: '1 to 2' },
      { level: 2, min: 3, max: 4, text: '3 to 4' },
      { level: 3, min: 5, max: 7, text: '5 to 7' },
      { level: 4, min: 8, max: 10, text: '8 to 10' },
    ])
  })

  it('agrees with the mapping for every integer up to the maximum', () => {
    for (const max of [1, 2, 3, 7, 13, 100]) {
      const heatmap = model({ data: { '2026-03-02': max } })
      const legend = getCalendarHeatmapLegend(heatmap)
      for (let value = 1; value <= max; value += 1) {
        const level = getDefaultCalendarHeatmapLevel(value, max, 5)
        const entry = legend[level]
        expect(value >= (entry.min as number) && value <= (entry.max as number)).toBe(true)
      }
    }
  })

  it('gives a level no integer value reaches no text', () => {
    const heatmap = model({ data: { '2026-03-02': 2, '2026-03-03': 1 } })
    expect(getCalendarHeatmapLegend(heatmap).map(({ text }) => text)).toEqual([
      'None',
      '',
      '',
      '1 to 1',
      '2 to 2',
    ])
  })

  it('falls back to the level number without data or with getLevel', () => {
    expect(getCalendarHeatmapLegend(model()).map((entry) => entry.text)).toEqual([
      'None',
      '1',
      '2',
      '3',
      '4',
    ])
    const custom = model({ data: { '2026-03-02': 5 }, getLevel: () => 1 })
    expect(getCalendarHeatmapLegend(custom)[2]).toEqual({
      level: 2,
      min: null,
      max: null,
      text: '2',
    })
  })
})

describe('keys', () => {
  it.each([
    { key: 'ArrowDown', rtl: false, expected: '2026-03-11' },
    { key: 'ArrowUp', rtl: false, expected: '2026-03-09' },
    { key: 'ArrowRight', rtl: false, expected: '2026-03-17' },
    { key: 'ArrowLeft', rtl: false, expected: '2026-03-03' },
    { key: 'ArrowDown', rtl: true, expected: '2026-03-11' },
    { key: 'ArrowRight', rtl: true, expected: '2026-03-03' },
    { key: 'ArrowLeft', rtl: true, expected: '2026-03-17' },
  ])('moves $key in horizontal (rtl $rtl) to $expected', ({ key, rtl, expected }) => {
    const heatmap = model({ rtl })
    const mapped = getCalendarHeatmapCalendarKey(key, 'horizontal', rtl)
    expect(getCalendarFocusTarget(heatmap.calendar, '2026-03-10', mapped)).toBe(expected)
  })

  it("keeps Calendar's map in vertical", () => {
    for (const key of ['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Home', 'End']) {
      expect(getCalendarHeatmapCalendarKey(key, 'vertical', true)).toBe(key)
    }
  })

  it('goes to the range ends with Ctrl+Home and Ctrl+End, by month with Page, never outside', () => {
    const heatmap = model({ start: '2026-01-15', end: '2026-12-10' })
    expect(getCalendarFocusTarget(heatmap.calendar, '2026-06-10', 'Home', false, true)).toBe(
      '2026-01-15',
    )
    expect(getCalendarFocusTarget(heatmap.calendar, '2026-06-10', 'End', false, true)).toBe(
      '2026-12-10',
    )
    expect(getCalendarFocusTarget(heatmap.calendar, '2026-06-10', 'PageDown')).toBe('2026-07-10')
    expect(getCalendarFocusTarget(heatmap.calendar, '2026-01-20', 'PageUp')).toBe('2026-01-15')
    expect(getCalendarFocusTarget(heatmap.calendar, '2026-12-10', 'ArrowRight')).toBe(null)
  })
})

describe('labels', () => {
  it('fills the defaults and keeps a default for an undefined override', () => {
    expect(getCalendarHeatmapLabels(undefined)).toBe(DEFAULT_CALENDAR_HEATMAP_LABELS)
    expect(getCalendarHeatmapLabels({ grid: 'Commits, {range}', empty: undefined })).toEqual({
      ...DEFAULT_CALENDAR_HEATMAP_LABELS,
      grid: 'Commits, {range}',
    })
  })
})
