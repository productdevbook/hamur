import { describe, expect, it } from 'vitest'
import {
  EMPTY_CALENDAR_INTERACTION,
  getCalendarFieldValue,
  getCalendarFocusTarget,
  getCalendarFormEntries,
  getCalendarInitialYear,
  getCalendarMonthGrid,
  getCalendarMonthOptions,
  getCalendarNavigationPress,
  getCalendarPeriodCellAriaProps,
  getCalendarPeriodState,
  getCalendarSelectedDates,
  getCalendarYearGrid,
  getCalendarYearOptions,
  getCalendarYearPage,
  getCalendarGridAriaProps,
  isCalendarFilled,
  isCalendarPeriodDisabled,
  isCalendarUnitValue,
  isCalendarValueEqual,
  readCalendarUnitValue,
  resolveCalendarModel,
  toCalendarUnit,
} from '../src/calendar'
import type { CalendarInput, CalendarInteraction } from '../src/calendar'
import type { DateString, YearString } from '../src/date'

function model(input: Partial<CalendarInput> = {}, interaction: Partial<CalendarInteraction> = {}) {
  return resolveCalendarModel(
    { mode: 'single', value: null, locale: 'en-US', today: '2026-11-07', ...input },
    { ...EMPTY_CALENDAR_INTERACTION, ...interaction },
  )
}

const months = (input: Partial<CalendarInput> = {}) =>
  model({ unit: 'month', view: 'month', ...input })
const years = (input: Partial<CalendarInput> = {}) =>
  model({ unit: 'year', view: 'year', ...input })
const key = (
  m: ReturnType<typeof model>,
  from: string,
  name: string,
  shift = false,
  ctrl = false,
) => getCalendarFocusTarget(m, from as DateString, name, shift, ctrl)

describe('the unit adapter', () => {
  it('accepts exactly the form of each unit', () => {
    expect(isCalendarUnitValue('day', '2026-11-07')).toBe(true)
    expect(isCalendarUnitValue('month', '2026-11')).toBe(true)
    expect(isCalendarUnitValue('year', '2026')).toBe(true)
    expect(isCalendarUnitValue('month', '2026-11-07')).toBe(false)
    expect(isCalendarUnitValue('year', '26')).toBe(false)
  })

  it('reads a whole number as a year and nothing else', () => {
    expect(readCalendarUnitValue('year', 2026)).toBe('2026')
    expect(readCalendarUnitValue('year', 2026.5)).toBe(null)
    expect(readCalendarUnitValue('month', 2026)).toBe(null)
  })

  it('truncates a finer value', () => {
    expect(toCalendarUnit('month', '2026-11-07')).toBe('2026-11')
    expect(toCalendarUnit('year', '2026-11-07')).toBe('2026')
    expect(toCalendarUnit('year', '2026-11')).toBe('2026')
  })

  it('expands a coarser value to its start', () => {
    expect(toCalendarUnit('month', '2026')).toBe('2026-01')
    expect(toCalendarUnit('day', '2026-11')).toBe('2026-11-01')
    expect(toCalendarUnit('day', '2026')).toBe('2026-01-01')
  })

  it('expands a coarser value to its end', () => {
    expect(toCalendarUnit('month', '2026', 'end')).toBe('2026-12')
    expect(toCalendarUnit('day', '2026-02', 'end')).toBe('2026-02-28')
    expect(toCalendarUnit('day', '2026', 'end')).toBe('2026-12-31')
  })

  it('returns null for anything that is no value', () => {
    expect(toCalendarUnit('month', 'November')).toBe(null)
    expect(toCalendarUnit('year', 2026)).toBe(null)
    expect(toCalendarUnit('day', null)).toBe(null)
  })
})

describe('value helpers per unit', () => {
  it('selects one month', () => {
    expect(getCalendarSelectedDates('single', '2026-11', 'month')).toEqual(['2026-11'])
  })

  it('drops values of another unit', () => {
    expect(
      getCalendarSelectedDates('multiple', ['2026-11', '2026-11-07', '2026'], 'month'),
    ).toEqual(['2026-11'])
  })

  it('sorts and deduplicates years', () => {
    expect(getCalendarSelectedDates('multiple', ['2030', '2026', '2030'], 'year')).toEqual([
      '2026',
      '2030',
    ])
  })

  it('orders a reversed range', () => {
    expect(
      getCalendarSelectedDates('range', { start: '2026-09', end: '2026-03' }, 'month'),
    ).toEqual(['2026-03', '2026-09'])
  })

  it('gives Field the month interval', () => {
    expect(getCalendarFieldValue('range', { start: '2026-01', end: '2026-03' }, 'month')).toBe(
      '2026-01/2026-03',
    )
  })

  it('gives Field the year interval and the year list', () => {
    expect(getCalendarFieldValue('range', { start: '2020', end: '2026' }, 'year')).toBe('2020/2026')
    expect(getCalendarFieldValue('multiple', ['2026', '2020'], 'year')).toBe('2020,2026')
  })

  it('counts a month calendar filled only with a month', () => {
    expect(isCalendarFilled('single', '2026-11', 'month')).toBe(true)
    expect(isCalendarFilled('single', '2026-11-07', 'month')).toBe(false)
    expect(isCalendarValueEqual('multiple', ['2026', '2020'], ['2020', '2026'], 'year')).toBe(true)
  })

  it('names the form entries of a year range', () => {
    expect(
      getCalendarFormEntries('range', { start: '2020', end: '2026' }, 'period', 'year'),
    ).toEqual([
      { key: 'start', name: 'period-start', value: '2020' },
      { key: 'end', name: 'period-end', value: '2026' },
    ])
  })
})

describe('bounds', () => {
  it('truncates a date min to its month', () => {
    const m = months({ min: '2026-03-15' })
    expect(isCalendarPeriodDisabled(m, 'month', '2026-02')).toBe(true)
    expect(isCalendarPeriodDisabled(m, 'month', '2026-03')).toBe(false)
  })

  it('expands a year max to its last month', () => {
    const m = months({ max: '2027' })
    expect(isCalendarPeriodDisabled(m, 'month', '2027-12')).toBe(false)
    expect(isCalendarPeriodDisabled(m, 'month', '2028-01')).toBe(true)
  })

  it('truncates a month max to its year', () => {
    const m = years({ max: '2028-06' })
    expect(isCalendarPeriodDisabled(m, 'year', '2028')).toBe(false)
    expect(isCalendarPeriodDisabled(m, 'year', '2029')).toBe(true)
  })

  it('applies isMonthDisabled to month values', () => {
    const m = months({ isMonthDisabled: (month) => month === '2026-05' })
    expect(isCalendarPeriodDisabled(m, 'month', '2026-05')).toBe(true)
    expect(isCalendarPeriodDisabled(m, 'month', '2026-06')).toBe(false)
  })

  it('blocks a navigation year only by the bounds', () => {
    const m = months({ view: 'year', max: '2028-06', isMonthDisabled: () => true })
    expect(isCalendarPeriodDisabled(m, 'year', '2028')).toBe(false)
    expect(isCalendarPeriodDisabled(m, 'year', '2029')).toBe(true)
  })
})

describe('the month and year grids', () => {
  it('lays twelve months in rows of four', () => {
    const grid = getCalendarMonthGrid(months({ visibleYear: '2026' }))
    expect(grid.rows.map((row) => row.length)).toEqual([4, 4, 4])
    expect(grid.rows[2][2].month).toBe('2026-11')
  })

  it('names the months and the year', () => {
    const grid = getCalendarMonthGrid(months({ visibleYear: '2026' }))
    expect(grid.label).toBe('2026')
    expect(grid.rows[2][2]).toMatchObject({
      label: 'November 2026',
      long: 'November',
      short: 'Nov',
    })
  })

  it('shows the next year at offset 1', () => {
    expect(getCalendarMonthGrid(months({ visibleYear: '2026' }), 1).year).toBe('2027')
  })

  it('lays a page of twelve years from visibleYear', () => {
    const grid = getCalendarYearGrid(years({ visibleYear: '2020' }))
    expect(grid.first).toBe('2020')
    expect(grid.last).toBe('2031')
    expect(grid.rows.map((row) => row.length)).toEqual([4, 4, 4])
  })

  it('takes yearsPerPage and columns', () => {
    const grid = getCalendarYearGrid(years({ visibleYear: '2020', yearsPerPage: 20, columns: 5 }))
    expect(grid.rows.map((row) => row.length)).toEqual([5, 5, 5, 5])
    expect(grid.last).toBe('2039')
  })

  it('stops a page at year 275759', () => {
    const grid = getCalendarYearGrid(years({ visibleYear: '275750' }))
    expect(grid.last).toBe('275759')
    expect(grid.rows.flat()).toHaveLength(10)
  })
})

describe('cell state and ARIA', () => {
  it('marks the current and the selected month', () => {
    const state = getCalendarPeriodState(months({ value: '2026-11' }), 'month', '2026-11')
    expect(state).toMatchObject({ current: true, selected: true, navigation: false })
    expect(state.label).toBe('November 2026, current month, selected')
  })

  it('gives a value cell the gridcell attributes', () => {
    const state = getCalendarPeriodState(months({ value: '2026-11' }), 'month', '2026-11')
    expect(getCalendarPeriodCellAriaProps(state)).toMatchObject({
      role: 'gridcell',
      'aria-selected': true,
      'aria-current': 'date',
      'data-value': '2026-11',
    })
  })

  it('leaves aria-selected off a disabled cell', () => {
    const state = getCalendarPeriodState(years({ max: '2026' }), 'year', '2027')
    const props = getCalendarPeriodCellAriaProps(state)
    expect(props['aria-selected']).toBe(undefined)
    expect(props['aria-disabled']).toBe(true)
  })

  it('marks a navigation cell that holds a selected value without a state word', () => {
    const m = model({ value: '2026-03-04', view: 'month', visibleMonth: '2026-11' })
    const state = getCalendarPeriodState(m, 'month', '2026-03')
    expect(state.hasSelection).toBe(true)
    expect(state.selected).toBe(false)
    expect(state.label).toBe('March 2026')
  })

  it('sets aria-multiselectable on the value grid only', () => {
    expect(
      getCalendarGridAriaProps(months({ mode: 'multiple', value: [] }), undefined),
    ).toMatchObject({ 'aria-multiselectable': true })
    const day = model({ mode: 'multiple', value: [], view: 'month' })
    expect(getCalendarGridAriaProps(day, undefined, '', 'month')['aria-multiselectable']).toBe(
      undefined,
    )
  })
})

describe('focus targets', () => {
  const m = months({ visibleYear: '2026' })
  const y = years({ visibleYear: '2020' })

  it('moves a month right by one', () => {
    expect(key(m, '2026-11', 'ArrowRight')).toBe('2026-12')
  })

  it('moves a month left across the year', () => {
    expect(key(m, '2026-01', 'ArrowLeft')).toBe('2025-12')
  })

  it('moves a month down by the columns', () => {
    expect(key(m, '2026-03', 'ArrowDown')).toBe('2026-07')
  })

  it('moves a month up by the columns', () => {
    expect(key(m, '2026-07', 'ArrowUp')).toBe('2026-03')
  })

  it('swaps left and right in right to left', () => {
    expect(key(months({ visibleYear: '2026', rtl: true }), '2026-11', 'ArrowLeft')).toBe('2026-12')
  })

  it('goes to the row edges with Home and End', () => {
    expect(key(m, '2026-11', 'Home')).toBe('2026-09')
    expect(key(m, '2026-10', 'End')).toBe('2026-12')
  })

  it('moves a year of months with PageDown and ten with Shift', () => {
    expect(key(m, '2026-11', 'PageDown')).toBe('2027-11')
    expect(key(m, '2026-11', 'PageDown', true)).toBe('2036-11')
  })

  it('skips a disabled month in the direction of the key', () => {
    const skip = months({ visibleYear: '2026', isMonthDisabled: (month) => month === '2026-12' })
    expect(key(skip, '2026-11', 'ArrowRight')).toBe('2027-01')
  })

  it('moves a year right by one', () => {
    expect(key(y, '2025', 'ArrowRight')).toBe('2026')
  })

  it('moves a year down by the columns', () => {
    expect(key(y, '2021', 'ArrowDown')).toBe('2025')
  })

  it('goes to the row edges of a year page', () => {
    expect(key(y, '2026', 'Home')).toBe('2024')
    expect(key(y, '2026', 'End')).toBe('2027')
  })

  it('moves a page of years with PageUp and ten pages with Shift+PageDown', () => {
    expect(key(y, '2025', 'PageUp')).toBe('2013')
    expect(key(y, '2025', 'PageDown', true)).toBe('2145')
  })

  it('goes to the first and last enabled year of the page with Ctrl+Home and Ctrl+End', () => {
    const bounded = years({ visibleYear: '2020', min: '2022', max: '2029' })
    expect(key(bounded, '2025', 'Home', false, true)).toBe('2022')
    expect(key(bounded, '2025', 'End', false, true)).toBe('2029')
  })

  it('keeps focus when the bound lies against the key', () => {
    const bounded = years({ visibleYear: '2020', min: '2040' })
    expect(key(bounded, '2025', 'ArrowLeft')).toBe(null)
  })

  it('goes to the first and last enabled day with Ctrl+Home and Ctrl+End', () => {
    const day = model({ visibleMonth: '2026-11', isDateDisabled: (date) => date === '2026-11-01' })
    expect(key(day, '2026-11-07', 'Home', false, true)).toBe('2026-11-02')
    expect(key(day, '2026-11-07', 'End', false, true)).toBe('2026-11-30')
  })

  it('ignores other Ctrl keys in the day grid', () => {
    expect(key(model({ visibleMonth: '2026-11' }), '2026-11-07', 'ArrowRight', false, true)).toBe(
      null,
    )
  })
})

describe('first pages (row 65)', () => {
  it('starts at the decade with twelve years a page', () => {
    expect(getCalendarYearPage('2026', 12)).toBe('2020')
  })

  it('starts at a multiple of yearsPerPage below ten', () => {
    expect(getCalendarYearPage('2026', 4)).toBe('2024')
  })

  it('moves back so max is on the page', () => {
    expect(getCalendarYearPage('2026', 12, null, '2026')).toBe('2015')
  })

  it('then moves forward to min', () => {
    expect(getCalendarYearPage('2026', 12, '2026', '2027')).toBe('2026')
  })

  it('takes the year of the value and keeps a date max', () => {
    expect(getCalendarInitialYear('year', 'single', '2026', undefined, { max: '2026-11-07' })).toBe(
      '2015',
    )
    expect(getCalendarYearPage('0005', 12)).toBe('0001' as YearString)
  })
})

describe('navigation press', () => {
  it('shows the days of a pressed month', () => {
    const m = model({ view: 'month', visibleMonth: '2026-11' })
    expect(getCalendarNavigationPress(m, '2026-03')).toEqual({
      view: 'day',
      visibleMonth: '2026-03',
    })
  })

  it('keeps the month number on a year press, clamped to max', () => {
    const m = model({ view: 'year', visibleMonth: '2026-11', max: '2031-05-01' })
    expect(getCalendarNavigationPress(m, '2030')).toEqual({
      view: 'month',
      visibleMonth: '2030-11',
    })
    expect(getCalendarNavigationPress(m, '2031')).toEqual({
      view: 'month',
      visibleMonth: '2031-05',
    })
  })

  it('sets the visible year of a month calendar and ignores a disabled year', () => {
    const m = months({ view: 'year', visibleYear: '2026', max: '2030' })
    expect(getCalendarNavigationPress(m, '2028')).toEqual({ view: 'month', visibleYear: '2028' })
    expect(getCalendarNavigationPress(m, '2031')).toBe(null)
  })
})

describe('option helpers', () => {
  it('lists the twelve months with long names', () => {
    const options = getCalendarMonthOptions('en-US', '2026')
    expect(options).toHaveLength(12)
    expect(options[10]).toEqual({ value: '2026-11', label: 'November', disabled: false })
  })

  it('disables the months outside min and max', () => {
    const options = getCalendarMonthOptions('en-US', '2026', '2026-03-15', '2026-09')
    expect(options.filter((option) => !option.disabled).map((option) => option.value)).toEqual([
      '2026-03',
      '2026-04',
      '2026-05',
      '2026-06',
      '2026-07',
      '2026-08',
      '2026-09',
    ])
  })

  it('lists the years from and to, disabling those outside the bounds', () => {
    const options = getCalendarYearOptions('en-US', '2024', '2028', null, '2026-06')
    expect(options.map((option) => option.value)).toEqual(['2024', '2025', '2026', '2027', '2028'])
    expect(options.map((option) => option.disabled)).toEqual([false, false, false, true, true])
  })
})
