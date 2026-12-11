import { describe, expect, it } from 'vitest'
import { parseDate } from '../src/date'
import {
  backspaceSegment,
  clampFieldDay,
  compareFieldValues,
  compareTimes,
  emptyFieldParts,
  formatFieldNumber,
  formatFieldValueText,
  formatTime,
  getFieldHiddenInput,
  getFieldSegments,
  getFieldSegmentAriaProps,
  getRangeError,
  getSegmentBounds,
  getSegmentPlaceholder,
  getSegmentText,
  getSegmentValueText,
  isFieldComplete,
  isWrappingRange,
  normalizeFieldValue,
  PAGE_AMOUNT,
  parseDateTime,
  parsePastedValue,
  parseTime,
  partsFromValue,
  resolveFieldConfig,
  setSegmentToBound,
  stepSegment,
  toAsciiDigits,
  typeCharacter,
  valueFromParts,
} from '../src/dateField'
import type { FieldConfig, FieldConfigInput, FieldEditableType, FieldParts } from '../src/dateField'

const DATE = resolveFieldConfig({ kind: 'date', locale: 'en-US' })
const TIME12 = resolveFieldConfig({ kind: 'time', locale: 'en-US' })
const TIME24 = resolveFieldConfig({ kind: 'time', locale: 'en-US', hourCycle: 24 })
const DATETIME = resolveFieldConfig({ kind: 'datetime', locale: 'en-US' })

const parts = (values: Partial<FieldParts> = {}): FieldParts => ({
  ...emptyFieldParts(),
  ...values,
})

/** Types each character in turn into one segment, as the controller does without advancing. */
function typeAll(config: FieldConfig, start: FieldParts, type: FieldEditableType, text: string) {
  let state = { parts: start, buffer: '', advance: false }
  for (const character of Array.from(text)) {
    state = typeCharacter(config, state.parts, type, state.buffer, character)
  }
  return state
}

const layout = (config: FieldConfig) =>
  config.layout.map((item) => (item.type === 'literal' ? item.text : item.type))

describe('dateField: value strings', () => {
  it.each([
    { text: '14:30', expected: { hour: 14, minute: 30, second: 0, millisecond: 0 } },
    { text: '14:30:15', expected: { hour: 14, minute: 30, second: 15, millisecond: 0 } },
    { text: '14:30:15.2', expected: { hour: 14, minute: 30, second: 15, millisecond: 200 } },
    { text: '14:30:15.25', expected: { hour: 14, minute: 30, second: 15, millisecond: 250 } },
    { text: '14:30:15.250', expected: { hour: 14, minute: 30, second: 15, millisecond: 250 } },
    { text: '00:00', expected: { hour: 0, minute: 0, second: 0, millisecond: 0 } },
    { text: '23:59:59.999', expected: { hour: 23, minute: 59, second: 59, millisecond: 999 } },
  ])('parseTime reads the HTML time form $text', ({ text, expected }) => {
    expect(parseTime(text)).toEqual(expected)
  })

  it.each(['24:00', '14:60', '14:30:60', '4:30', '14:3', '14:30:15.2500', '14-30', '', null, 1430])(
    'parseTime rejects %s',
    (text) => {
      expect(parseTime(text)).toBe(null)
    },
  )

  it.each([
    { granularity: 'hour', expected: '14:00' },
    { granularity: 'minute', expected: '14:30' },
    { granularity: 'second', expected: '14:30:15' },
    { granularity: 'millisecond', expected: '14:30:15.250' },
  ] as const)('formatTime writes the canonical $granularity form', ({ granularity, expected }) => {
    expect(formatTime({ hour: 14, minute: 30, second: 15, millisecond: 250 }, granularity)).toBe(
      expected,
    )
  })

  it('D-V2: compareTimes compares by the parsed value', () => {
    expect(compareTimes('14:30', '14:30:00.000')).toBe(0)
    expect(compareTimes('14:30', '14:30:00')).toBe(0)
    expect(compareTimes('14:30:00.001', '14:30')).toBe(1)
    expect(compareTimes('09:00', '14:30')).toBe(-1)
    expect(compareFieldValues('datetime', '2026-11-07T14:30', '2026-11-07T14:30:00.000')).toBe(0)
    expect(compareFieldValues('datetime', '2026-11-06T23:00', '2026-11-07T01:00')).toBe(-1)
  })

  it('parseDateTime takes T or the HTML space separator', () => {
    expect(parseDateTime('2026-11-07T14:30')).toMatchObject({ year: 2026, hour: 14 })
    expect(parseDateTime('2026-11-07 14:30')).toMatchObject({ year: 2026, hour: 14 })
    expect(parseDateTime('2026-11-07')).toBe(null)
    expect(parseDateTime('2026-02-30T14:30')).toBe(null)
  })

  it.each([
    { config: TIME12, value: '14:30:00.000', expected: '14:30' },
    { config: TIME12, value: '14:30:15', expected: '14:30' },
    {
      config: resolveFieldConfig({ kind: 'time', granularity: 'second' }),
      value: '14:30',
      expected: '14:30:00',
    },
    {
      config: resolveFieldConfig({ kind: 'time', granularity: 'millisecond' }),
      value: '14:30:15.2',
      expected: '14:30:15.200',
    },
    { config: DATETIME, value: '2026-11-07 14:30:59', expected: '2026-11-07T14:30' },
    { config: DATE, value: '2026-11-07', expected: '2026-11-07' },
  ])('normalizeFieldValue writes $value as $expected', ({ config, value, expected }) => {
    expect(normalizeFieldValue(config, value)).toBe(expected)
  })

  it('normalizeFieldValue rejects a value of another kind', () => {
    expect(normalizeFieldValue(DATE, '14:30')).toBe(null)
    expect(normalizeFieldValue(TIME12, '2026-11-07')).toBe(null)
    expect(normalizeFieldValue(DATE, '2026-02-30')).toBe(null)
  })
})

describe('dateField: configuration', () => {
  it.each([
    { locale: 'en-US', expected: ['month', '/', 'day', '/', 'year'] },
    { locale: 'de-DE', expected: ['day', '.', 'month', '.', 'year'] },
    { locale: 'ja-JP', expected: ['year', '/', 'month', '/', 'day'] },
    { locale: 'ar-EG', expected: ['day', '‏/', 'month', '‏/', 'year'] },
  ])('lays out a date for $locale', ({ locale, expected }) => {
    expect(layout(resolveFieldConfig({ kind: 'date', locale }))).toEqual(expected)
  })

  // ICU 72+ separates the en-US day period with U+202F, older ICU with a space.
  const enUSPeriodSeparator =
    new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: 'numeric' })
      .formatToParts(new Date(2026, 0, 1, 14, 30))
      .find((part, index, parts) => parts[index + 1]?.type === 'dayPeriod')?.value ?? ' '

  it.each([
    {
      locale: 'en-US',
      expected: ['hour', ':', 'minute', enUSPeriodSeparator, 'dayPeriod'],
      cycle: 12,
    },
    { locale: 'de-DE', expected: ['hour', ':', 'minute'], cycle: 24 },
    { locale: 'ja-JP', expected: ['hour', ':', 'minute'], cycle: 24 },
    { locale: 'ar-EG', expected: ['hour', ':', 'minute', ' ', 'dayPeriod'], cycle: 12 },
  ])('lays out a time for $locale with its cycle', ({ locale, expected, cycle }) => {
    const config = resolveFieldConfig({ kind: 'time', locale })
    expect(layout(config)).toEqual(expected)
    expect(config.hourCycle).toBe(cycle)
  })

  it('defaults the locale to en-US', () => {
    expect(resolveFieldConfig({ kind: 'date' }).locale).toBe('en-US')
  })

  it('adds a day period when a 24-hour locale is given hourCycle 12', () => {
    expect(resolveFieldConfig({ kind: 'time', locale: 'de-DE', hourCycle: 12 }).types).toEqual([
      'hour',
      'minute',
      'dayPeriod',
    ])
  })

  it('takes the locale day periods', () => {
    expect(resolveFieldConfig({ kind: 'time', locale: 'ja-JP', hourCycle: 12 }).periods).toEqual([
      '午前',
      '午後',
    ])
    expect(resolveFieldConfig({ kind: 'time', locale: 'ar-EG' }).periods).toEqual(['ص', 'م'])
  })

  it('D-V5: the default step 60 hides the seconds', () => {
    const config = resolveFieldConfig({ kind: 'time' })
    expect(config.granularity).toBe('minute')
    expect(config.types).not.toContain('second')
    expect(config.step).toBe(null)
    expect(resolveFieldConfig({ kind: 'time', step: 60 }).types).not.toContain('second')
  })

  it.each([
    { input: { step: 30 }, granularity: 'second', step: 30 },
    { input: { granularity: 'second' }, granularity: 'second', step: 1 },
    { input: { granularity: 'millisecond' }, granularity: 'millisecond', step: 0.001 },
    { input: { step: 0.5 }, granularity: 'millisecond', step: 0.5 },
    { input: { step: 3600 }, granularity: 'hour', step: 3600 },
    { input: { granularity: 'hour' }, granularity: 'hour', step: 3600 },
    { input: { step: 900 }, granularity: 'minute', step: 900 },
  ] as const)(
    'D-V5: resolves $input to granularity $granularity and step $step',
    ({ input, granularity, step }) => {
      const config = resolveFieldConfig({ kind: 'time', ...(input as Partial<FieldConfigInput>) })
      expect(config.granularity).toBe(granularity)
      expect(config.step).toBe(step)
    },
  )

  it('D-V5: shows the seconds with step 30 or granularity second, and the fraction with millisecond', () => {
    expect(resolveFieldConfig({ kind: 'time', step: 30, hourCycle: 24 }).types).toEqual([
      'hour',
      'minute',
      'second',
    ])
    expect(
      resolveFieldConfig({ kind: 'time', granularity: 'second', hourCycle: 24 }).types,
    ).toEqual(['hour', 'minute', 'second'])
    expect(
      resolveFieldConfig({ kind: 'time', granularity: 'millisecond', hourCycle: 24 }).types,
    ).toEqual(['hour', 'minute', 'second', 'millisecond'])
  })

  it('moves the minute by step / 60 when the step is whole minutes', () => {
    expect(resolveFieldConfig({ kind: 'time', step: 900 }).increments.minute).toBe(15)
    expect(resolveFieldConfig({ kind: 'time', step: 30 }).increments.second).toBe(30)
    expect(resolveFieldConfig({ kind: 'time', step: 7200 }).increments.hour).toBe(2)
    expect(resolveFieldConfig({ kind: 'time' }).increments.minute).toBe(1)
  })

  it('forceLeadingZeros pads the day, month and hour, and false removes the locale padding', () => {
    const forced = resolveFieldConfig({ kind: 'date', forceLeadingZeros: true })
    expect(getSegmentText(forced, parts({ day: 7 }), 'day')).toBe('07')
    expect(getSegmentText(DATE, parts({ day: 7 }), 'day')).toBe('7')
    const de24 = resolveFieldConfig({ kind: 'time', locale: 'de-DE' })
    expect(getSegmentText(de24, parts({ hour: 9 }), 'hour')).toBe('09')
    const unpadded = resolveFieldConfig({ kind: 'time', locale: 'de-DE', forceLeadingZeros: false })
    expect(getSegmentText(unpadded, parts({ hour: 9 }), 'hour')).toBe('9')
    // Display only: the value is the same.
    expect(valueFromParts(forced, parts({ year: 2026, month: 1, day: 7 }))).toBe('2026-01-07')
  })
})

describe('dateField: digits and texts', () => {
  it('reads Arabic-Indic, Persian and full-width digits as ASCII', () => {
    expect(toAsciiDigits('٢٠٢٦')).toBe('2026')
    expect(toAsciiDigits('۲۰۲۶')).toBe('2026')
    expect(toAsciiDigits('２０２６')).toBe('2026')
    expect(toAsciiDigits('१२')).toBe('12')
  })

  it('reads full-width letters as ASCII (NFKC) for month names and day periods', () => {
    expect(toAsciiDigits('ｎｏｖ')).toBe('nov')
    expect(typeCharacter(DATE, parts(), 'month', '', 'ｎ').parts.month).toBe(11)
    expect(typeCharacter(TIME12, parts(), 'dayPeriod', '', 'ｐ').parts.dayPeriod).toBe(1)
  })

  it('shows the locale digits', () => {
    expect(formatFieldNumber('ar-EG', 5, 2)).toBe('٠٥')
    expect(formatFieldNumber('en-US', 5, 2)).toBe('05')
    const config = resolveFieldConfig({ kind: 'date', locale: 'ar-EG' })
    expect(getSegmentText(config, parts({ year: 2026 }), 'year')).toBe('٢٠٢٦')
  })

  it('types Arabic-Indic digits into a segment', () => {
    const config = resolveFieldConfig({ kind: 'date', locale: 'ar-EG' })
    expect(typeAll(config, parts(), 'year', '٢٠٢٦').parts.year).toBe(2026)
  })

  it('gives English placeholders in English and dashes elsewhere', () => {
    expect(getSegmentPlaceholder(DATE, 'year')).toBe('yyyy')
    expect(getSegmentPlaceholder(DATE, 'month')).toBe('mm')
    expect(getSegmentPlaceholder(DATE, 'day')).toBe('dd')
    expect(
      getSegmentPlaceholder(resolveFieldConfig({ kind: 'date', locale: 'de-DE' }), 'day'),
    ).toBe('––')
  })

  it('gives a value text for the month, the day period, the 12-hour hour and an empty segment', () => {
    const value = parts({ month: 11, hour: 2, dayPeriod: 1, minute: 5 })
    expect(getSegmentValueText(DATE, value, 'month', undefined)).toBe('November')
    expect(getSegmentValueText(TIME12, value, 'hour', undefined)).toBe('2 PM')
    expect(getSegmentValueText(TIME12, value, 'dayPeriod', undefined)).toBe('PM')
    expect(getSegmentValueText(TIME12, value, 'minute', undefined)).toBe(undefined)
    expect(getSegmentValueText(TIME24, parts({ hour: 14 }), 'hour', undefined)).toBe(undefined)
    expect(getSegmentValueText(DATE, parts(), 'day', undefined)).toBe('Empty')
    expect(getSegmentValueText(DATE, parts(), 'day', { empty: 'Leer' })).toBe('Leer')
  })

  it('omits aria-valuenow on an empty segment and keeps min and max', () => {
    const [month] = getFieldSegments(DATE, parts())
    const props = getFieldSegmentAriaProps({
      config: DATE,
      parts: parts(),
      segment: month,
      role: 'spinbutton',
      labels: undefined,
      id: 'f-month',
      labelledBy: 'label',
      describedBy: undefined,
      errorMessage: undefined,
      invalid: false,
      required: false,
      readOnly: false,
      disabled: false,
      isFirst: true,
      isLast: false,
      autoComplete: undefined,
    })
    expect(props['aria-valuenow']).toBe(undefined)
    expect(props['aria-valuemin']).toBe(1)
    expect(props['aria-valuemax']).toBe(12)
    expect(props['aria-valuetext']).toBe('Empty')
    expect(props['aria-labelledby']).toBe('f-month label')
    expect(props.name).toBe(undefined)
  })

  it('formats the full value text of each kind', () => {
    expect(formatFieldValueText(DATE, '2026-11-07')).toBe('Saturday, November 7, 2026')
    expect(formatFieldValueText(TIME12, '14:30')).toBe('2:30 PM')
    expect(formatFieldValueText(DATETIME, '2026-11-07T14:30')).toBe(
      'Saturday, November 7, 2026 at 2:30 PM',
    )
    expect(formatFieldValueText(DATE, null)).toBe('')
  })
})

describe('dateField: segment bounds', () => {
  it('bounds the day by the month and year, and Feb 29 with a blank year', () => {
    expect(getSegmentBounds(DATE, 'day', parts())).toEqual({ min: 1, max: 31 })
    expect(getSegmentBounds(DATE, 'day', parts({ month: 2 }))).toEqual({ min: 1, max: 29 })
    expect(getSegmentBounds(DATE, 'day', parts({ month: 2, year: 2026 }))).toEqual({
      min: 1,
      max: 28,
    })
    expect(getSegmentBounds(DATE, 'day', parts({ month: 2, year: 2028 }))).toEqual({
      min: 1,
      max: 29,
    })
    expect(getSegmentBounds(DATE, 'day', parts({ month: 11 }))).toEqual({ min: 1, max: 30 })
  })

  it('bounds the hour by the cycle', () => {
    expect(getSegmentBounds(TIME12, 'hour', parts())).toEqual({ min: 1, max: 12 })
    expect(getSegmentBounds(TIME24, 'hour', parts())).toEqual({ min: 0, max: 23 })
    expect(getSegmentBounds(TIME12, 'minute', parts())).toEqual({ min: 0, max: 59 })
    expect(getSegmentBounds(DATE, 'year', parts())).toEqual({ min: 1, max: 9999 })
  })
})

describe('dateField: typeCharacter', () => {
  it('month 1 waits for a second digit', () => {
    const edit = typeCharacter(DATE, parts(), 'month', '', '1')
    expect(edit).toMatchObject({ buffer: '1', advance: false })
    expect(edit.parts.month).toBe(1)
    expect(typeCharacter(DATE, edit.parts, 'month', '1', '2')).toMatchObject({
      buffer: '',
      advance: true,
      parts: { month: 12 },
    })
  })

  it.each([2, 3, 4, 5, 6, 7, 8, 9])('month %s advances at once', (digit) => {
    expect(typeCharacter(DATE, parts(), 'month', '', String(digit))).toMatchObject({
      buffer: '',
      advance: true,
      parts: { month: digit },
    })
  })

  it('month 0 waits without a value, and 0 then 5 is May', () => {
    const edit = typeCharacter(DATE, parts(), 'month', '', '0')
    expect(edit).toMatchObject({ buffer: '0', advance: false, parts: { month: null } })
    expect(typeCharacter(DATE, edit.parts, 'month', '0', '5').parts.month).toBe(5)
  })

  it('overflow restarts with the new digit', () => {
    expect(typeCharacter(DATE, parts({ month: 1 }), 'month', '1', '5')).toMatchObject({
      parts: { month: 5 },
      advance: true,
    })
    expect(typeCharacter(TIME24, parts({ hour: 2 }), 'hour', '2', '5')).toMatchObject({
      parts: { hour: 5 },
      advance: true,
    })
  })

  it('advances the day by the month maximum', () => {
    expect(typeCharacter(DATE, parts(), 'day', '', '3').advance).toBe(false)
    expect(typeCharacter(DATE, parts({ month: 2 }), 'day', '', '3').advance).toBe(true)
    expect(typeCharacter(DATE, parts({ month: 2 }), 'day', '', '2').advance).toBe(false)
    expect(typeCharacter(DATE, parts(), 'day', '', '4').advance).toBe(true)
    expect(typeCharacter(DATE, parts({ month: 2 }), 'day', '3', '1')).toMatchObject({
      parts: { day: 1 },
      buffer: '1',
    })
  })

  it('advances the 12-hour hour after 2 to 9 and waits after 1', () => {
    expect(typeCharacter(TIME12, parts(), 'hour', '', '1').advance).toBe(false)
    expect(typeCharacter(TIME12, parts(), 'hour', '', '2').advance).toBe(true)
    expect(typeCharacter(TIME12, parts(), 'hour', '1', '2').parts.hour).toBe(12)
    expect(typeCharacter(TIME12, parts(), 'hour', '1', '3').parts.hour).toBe(3)
  })

  it('advances the 24-hour hour after 3 to 9 and waits after 0 to 2', () => {
    expect(typeCharacter(TIME24, parts(), 'hour', '', '2').advance).toBe(false)
    expect(typeCharacter(TIME24, parts(), 'hour', '', '3').advance).toBe(true)
    expect(typeCharacter(TIME24, parts(), 'hour', '', '0')).toMatchObject({
      parts: { hour: 0 },
      advance: false,
    })
    expect(typeCharacter(TIME24, parts(), 'hour', '2', '3').parts.hour).toBe(23)
  })

  it.each([6, 7, 8, 9])('minute and second %s advance at once', (digit) => {
    expect(typeCharacter(TIME12, parts(), 'minute', '', String(digit)).advance).toBe(true)
    const seconds = resolveFieldConfig({ kind: 'time', granularity: 'second' })
    expect(typeCharacter(seconds, parts(), 'second', '', String(digit)).advance).toBe(true)
  })

  it('minute 5 waits', () => {
    expect(typeCharacter(TIME12, parts(), 'minute', '', '5').advance).toBe(false)
  })

  it('clampFieldDay (the blur finalize) clamps a day the short year cannot hold', () => {
    const state = typeAll(DATE, parts({ month: 2, day: 29 }), 'year', '202')
    expect(clampFieldDay(DATE, state.parts)).toMatchObject({ year: 202, month: 2, day: 28 })
    expect(clampFieldDay(DATE, parts({ month: 2, day: 29 })).day).toBe(29)
  })

  it('advances the year only at four digits and keeps the day unclamped until then', () => {
    let state = typeAll(DATE, parts({ month: 2, day: 29 }), 'year', '202')
    expect(state).toMatchObject({ buffer: '202', advance: false })
    expect(state.parts.day).toBe(29)
    state = typeCharacter(DATE, state.parts, 'year', state.buffer, '6')
    expect(state).toMatchObject({ buffer: '', advance: true, parts: { year: 2026, day: 28 } })
  })

  it('picks a month by its name prefix', () => {
    expect(typeCharacter(DATE, parts(), 'month', '', 'n')).toMatchObject({
      parts: { month: 11 },
      advance: true,
    })
    expect(typeAll(DATE, parts(), 'month', 'ju')).toMatchObject({
      parts: { month: 6 },
      buffer: 'ju',
      advance: false,
    })
    expect(typeAll(DATE, parts(), 'month', 'jul').parts.month).toBe(7)
    expect(
      typeAll(resolveFieldConfig({ kind: 'date', locale: 'de-DE' }), parts(), 'month', 'mä'),
    ).toMatchObject({ parts: { month: 3 } })
  })

  it('picks a day period by a or p, or the locale prefix', () => {
    expect(typeCharacter(TIME12, parts(), 'dayPeriod', '', 'p').parts.dayPeriod).toBe(1)
    expect(typeCharacter(TIME12, parts(), 'dayPeriod', '', 'A').parts.dayPeriod).toBe(0)
    const ja = resolveFieldConfig({ kind: 'time', locale: 'ja-JP', hourCycle: 12 })
    expect(typeCharacter(ja, parts(), 'dayPeriod', '', 'p').parts.dayPeriod).toBe(1)
  })

  it('ignores letters in the other segments', () => {
    for (const type of ['day', 'year'] as const) {
      expect(typeCharacter(DATE, parts(), type, '', 'n')).toEqual({
        parts: parts(),
        buffer: '',
        advance: false,
      })
    }
    expect(typeCharacter(TIME12, parts(), 'minute', '', 'p').parts).toEqual(parts())
    expect(typeCharacter(TIME12, parts(), 'dayPeriod', '', 'x').parts).toEqual(parts())
  })

  it('ignores digits in the day period', () => {
    expect(typeCharacter(TIME12, parts(), 'dayPeriod', '', '1').parts).toEqual(parts())
  })

  it('a separator or a space advances a filled segment only', () => {
    expect(typeCharacter(DATE, parts({ month: 1 }), 'month', '1', '/')).toMatchObject({
      buffer: '',
      advance: true,
    })
    expect(typeCharacter(DATE, parts({ month: 1 }), 'month', '1', ' ').advance).toBe(true)
    expect(typeCharacter(DATE, parts(), 'month', '', '/').advance).toBe(false)
    expect(typeCharacter(TIME12, parts({ hour: 1 }), 'hour', '1', ':').advance).toBe(true)
  })
})

describe('dateField: stepping and clearing', () => {
  it('wraps a segment without carrying into the next', () => {
    expect(
      stepSegment(DATE, parts({ year: 2026, month: 12, day: 31 }), 'month', 1, parts()),
    ).toEqual(parts({ year: 2026, month: 1, day: 31 }))
    expect(stepSegment(DATE, parts({ year: 2026, month: 1, day: 31 }), 'day', 1, parts())).toEqual(
      parts({ year: 2026, month: 1, day: 1 }),
    )
    expect(stepSegment(DATE, parts({ month: 1, day: 1 }), 'day', -1, parts()).day).toBe(31)
    expect(stepSegment(TIME24, parts({ hour: 23, minute: 59 }), 'minute', 1, parts())).toEqual(
      parts({ hour: 23, minute: 0 }),
    )
    expect(stepSegment(TIME12, parts({ hour: 12, dayPeriod: 0 }), 'hour', 1, parts())).toEqual(
      parts({ hour: 1, dayPeriod: 0 }),
    )
    expect(stepSegment(TIME12, parts({ dayPeriod: 1 }), 'dayPeriod', 1, parts()).dayPeriod).toBe(0)
  })

  it('starts an empty segment from the placeholder', () => {
    const placeholder = parts({ year: 2020, month: 5, day: 15 })
    expect(stepSegment(DATE, parts(), 'month', 1, placeholder).month).toBe(5)
    expect(stepSegment(DATE, parts(), 'year', -1, placeholder).year).toBe(2020)
    expect(stepSegment(DATE, parts(), 'day', 1, parts()).day).toBe(1)
  })

  it('clamps the day when stepping the month', () => {
    expect(
      stepSegment(DATE, parts({ year: 2026, month: 1, day: 31 }), 'month', 1, parts()),
    ).toEqual(parts({ year: 2026, month: 2, day: 28 }))
  })

  it('has the page amounts of the design', () => {
    expect(PAGE_AMOUNT).toMatchObject({
      year: 10,
      month: 3,
      day: 7,
      hour: 6,
      minute: 15,
      second: 15,
    })
    expect(stepSegment(DATE, parts({ month: 11 }), 'month', PAGE_AMOUNT.month, parts()).month).toBe(
      2,
    )
  })

  it('Home and End set the segment bounds', () => {
    expect(setSegmentToBound(DATE, parts({ month: 2, year: 2026 }), 'day', 'max').day).toBe(28)
    expect(setSegmentToBound(DATE, parts({ day: 9 }), 'day', 'min').day).toBe(1)
    expect(setSegmentToBound(TIME24, parts(), 'hour', 'max').hour).toBe(23)
  })

  it('Backspace drops the last digit, then clears', () => {
    let edit = backspaceSegment(DATE, parts({ year: 2026 }), 'year')
    expect(edit).toMatchObject({ parts: { year: 202 }, buffer: '202' })
    edit = backspaceSegment(DATE, parts({ month: 7 }), 'month')
    expect(edit).toMatchObject({ parts: { month: null }, buffer: '' })
    expect(backspaceSegment(TIME12, parts({ dayPeriod: 1 }), 'dayPeriod').parts.dayPeriod).toBe(
      null,
    )
  })
})

describe('dateField: values from parts', () => {
  it('is null until every segment is filled and the date is real', () => {
    expect(valueFromParts(DATE, parts({ year: 2026, month: 11 }))).toBe(null)
    expect(valueFromParts(DATE, parts({ year: 2026, month: 2, day: 30 }))).toBe(null)
    expect(valueFromParts(DATE, parts({ year: 2026, month: 11, day: 7 }))).toBe('2026-11-07')
    expect(valueFromParts(DATE, parts({ year: 26, month: 11, day: 7 }))).toBe('0026-11-07')
    expect(isFieldComplete(DATE, parts({ year: 2026, month: 2, day: 30 }))).toBe(true)
  })

  it('huntabyte/bits-ui#2145: 12 AM is hour 0, 12 PM is 12, and 12:30 AM is 00:30', () => {
    expect(valueFromParts(TIME12, parts({ hour: 12, minute: 0, dayPeriod: 0 }))).toBe('00:00')
    expect(valueFromParts(TIME12, parts({ hour: 12, minute: 0, dayPeriod: 1 }))).toBe('12:00')
    expect(valueFromParts(TIME12, parts({ hour: 12, minute: 30, dayPeriod: 0 }))).toBe('00:30')
    expect(valueFromParts(TIME12, parts({ hour: 3, minute: 5, dayPeriod: 1 }))).toBe('15:05')
    expect(partsFromValue(TIME12, '00:30')).toMatchObject({ hour: 12, minute: 30, dayPeriod: 0 })
    expect(partsFromValue(TIME12, '12:30')).toMatchObject({ hour: 12, minute: 30, dayPeriod: 1 })
  })

  it('round trips every minute of the day through the 12-hour and the 24-hour cycle', () => {
    for (let hour = 0; hour < 24; hour += 1) {
      for (const minute of [0, 1, 30, 59]) {
        const value = formatTime({ hour, minute, second: 0, millisecond: 0 })
        for (const config of [TIME12, TIME24]) {
          expect(valueFromParts(config, partsFromValue(config, value)!)).toBe(value)
        }
      }
    }
  })

  it('writes the value at the granularity', () => {
    const seconds = resolveFieldConfig({ kind: 'time', granularity: 'second', hourCycle: 24 })
    expect(valueFromParts(seconds, parts({ hour: 14, minute: 30, second: 15 }))).toBe('14:30:15')
    const fraction = resolveFieldConfig({ kind: 'time', granularity: 'millisecond', hourCycle: 24 })
    expect(
      valueFromParts(fraction, parts({ hour: 14, minute: 30, second: 15, millisecond: 250 })),
    ).toBe('14:30:15.250')
    const hours = resolveFieldConfig({ kind: 'time', granularity: 'hour', hourCycle: 24 })
    expect(valueFromParts(hours, parts({ hour: 14 }))).toBe('14:00')
    expect(
      valueFromParts(
        resolveFieldConfig({ kind: 'datetime', hourCycle: 24 }),
        parts({ year: 2026, month: 11, day: 7, hour: 14, minute: 30 }),
      ),
    ).toBe('2026-11-07T14:30')
  })
})

describe('dateField: parsePastedValue', () => {
  it.each([
    { config: DATE, text: '2026-11-07', expected: { year: 2026, month: 11, day: 7 } },
    { config: DATE, text: ' 11/07/2026 ', expected: { year: 2026, month: 11, day: 7 } },
    {
      config: resolveFieldConfig({ kind: 'date', locale: 'de-DE' }),
      text: '07.11.2026',
      expected: { year: 2026, month: 11, day: 7 },
    },
    {
      config: resolveFieldConfig({ kind: 'date', locale: 'ja-JP' }),
      text: '2026/11/07',
      expected: { year: 2026, month: 11, day: 7 },
    },
    {
      config: resolveFieldConfig({ kind: 'date', locale: 'ar-EG' }),
      text: '٧/١١/٢٠٢٦',
      expected: { year: 2026, month: 11, day: 7 },
    },
    { config: TIME12, text: '14:30', expected: { hour: 2, minute: 30, dayPeriod: 1 } },
    { config: TIME12, text: '2:30 PM', expected: { hour: 2, minute: 30, dayPeriod: 1 } },
    { config: TIME12, text: '2:30 am', expected: { hour: 2, minute: 30, dayPeriod: 0 } },
    { config: TIME24, text: '14:30', expected: { hour: 14, minute: 30 } },
    {
      config: DATETIME,
      text: '2026-11-07 14:30',
      expected: { year: 2026, day: 7, hour: 2, dayPeriod: 1 },
    },
    {
      config: DATETIME,
      text: '11/07/2026, 2:30 PM',
      expected: { year: 2026, day: 7, hour: 2, dayPeriod: 1 },
    },
  ])('reads $text', ({ config, text, expected }) => {
    expect(parsePastedValue(config, text)).toMatchObject(expected)
  })

  it.each([
    { config: DATE, text: 'hello' },
    { config: DATE, text: '13/07/2026' },
    { config: DATE, text: '02/30/2026' },
    { config: DATE, text: '11/07' },
    { config: DATE, text: '11/07/2026/1' },
    { config: TIME12, text: '2:30' },
    { config: TIME12, text: '2:30 XM' },
    { config: TIME12, text: '13:30 PM' },
    { config: TIME24, text: '24:00' },
    { config: DATETIME, text: '2026-11-07' },
  ])('rejects $text', ({ config, text }) => {
    expect(parsePastedValue(config, text)).toBe(null)
  })
})

describe('dateField: ranges', () => {
  it('reports under and over a plain range', () => {
    expect(getRangeError('date', '2026-11-04', '2026-11-05', undefined)).toBe('under')
    expect(getRangeError('date', '2026-11-06', undefined, '2026-11-05')).toBe('over')
    expect(getRangeError('date', '2026-11-05', '2026-11-05', '2026-11-05')).toBe(null)
    expect(getRangeError('date', null, '2026-11-05', undefined)).toBe(null)
    expect(getRangeError('time', '14:30', '14:30:00.000', undefined)).toBe(null)
  })

  it('D-V4: a TimeField range with min after max wraps across midnight', () => {
    expect(isWrappingRange('time', '22:00', '06:00')).toBe(true)
    expect(isWrappingRange('date', '2026-11-08', '2026-11-07')).toBe(false)
    expect(getRangeError('time', '23:00', '22:00', '06:00')).toBe(null)
    expect(getRangeError('time', '02:00', '22:00', '06:00')).toBe(null)
    expect(getRangeError('time', '22:00', '22:00', '06:00')).toBe(null)
    expect(getRangeError('time', '06:00', '22:00', '06:00')).toBe(null)
    expect(getRangeError('time', '12:00', '22:00', '06:00')).not.toBe(null)
    expect(getRangeError('time', '06:01', '22:00', '06:00')).not.toBe(null)
  })

  it('D-V4: a DateTimeField range with min after max is not a wrap', () => {
    expect(
      getRangeError('datetime', '2026-11-07T23:00', '2026-11-07T22:00', '2026-11-07T06:00'),
    ).toBe('over')
  })
})

describe('dateField: the hidden input', () => {
  it('D-V6: carries the incomplete message for a partial value', () => {
    const hidden = getFieldHiddenInput({
      config: DATE,
      value: null,
      started: true,
      min: undefined,
      max: undefined,
      labels: undefined,
    })
    expect(hidden).toMatchObject({ type: 'date', value: '', message: expect.any(String) })
    expect(hidden.message).not.toBe('')
    expect(
      getFieldHiddenInput({
        config: DATE,
        value: null,
        started: true,
        min: undefined,
        max: undefined,
        labels: { incomplete: 'Unvollständig' },
      }).message,
    ).toBe('Unvollständig')
  })

  it('D-V6: has no message empty or complete', () => {
    for (const [value, started] of [
      [null, false],
      ['2026-11-07', false],
    ] as const) {
      expect(
        getFieldHiddenInput({
          config: DATE,
          value,
          started,
          min: undefined,
          max: undefined,
          labels: undefined,
        }).message,
      ).toBe('')
    }
  })

  it('drops min and max of a wrapping time range and reports a value in its gap', () => {
    const inGap = getFieldHiddenInput({
      config: TIME24,
      value: '12:00',
      started: false,
      min: '22:00',
      max: '06:00',
      labels: undefined,
    })
    expect(inGap).toMatchObject({ type: 'time', min: undefined, max: undefined })
    expect(inGap.message).not.toBe('')
    const inside = getFieldHiddenInput({
      config: TIME24,
      value: '23:00',
      started: false,
      min: '22:00',
      max: '06:00',
      labels: undefined,
    })
    expect(inside.message).toBe('')
  })

  it('normalizes min and max and writes the step', () => {
    const config = resolveFieldConfig({ kind: 'time', step: 900 })
    expect(
      getFieldHiddenInput({
        config,
        value: '10:15',
        started: false,
        min: '09:00:00.000',
        max: '17:00',
        labels: undefined,
      }),
    ).toMatchObject({ min: '09:00', max: '17:00', step: 900, type: 'time' })
    expect(
      getFieldHiddenInput({
        config: DATETIME,
        value: null,
        started: false,
        min: undefined,
        max: undefined,
        labels: undefined,
      }).type,
    ).toBe('datetime-local')
  })
})

/** Every digit sequence of up to `length` digits. */
function sequences(length: number) {
  const result: string[] = []
  const grow = (prefix: string) => {
    if (prefix.length > 0) {
      result.push(prefix)
    }
    if (prefix.length < length) {
      for (let digit = 0; digit < 10; digit += 1) {
        grow(prefix + digit)
      }
    }
  }
  grow('')
  return result
}

describe('dateField: every digit sequence ends in a legal state', () => {
  const LOCALES = [
    'en-US',
    'de-DE',
    'ja-JP',
    'ar-EG',
    'fa-IR',
    'he-IL',
    'th-TH',
    'zh-CN',
    'ko-KR',
    'fr-CM',
  ]

  const SHORT = sequences(3)
  const LONG = sequences(4)

  it.each(LOCALES)('%s', (locale) => {
    for (const kind of ['date', 'time', 'datetime'] as const) {
      // `millisecond` shows every time segment, so it covers the coarser granularities' bounds.
      for (const granularity of kind === 'date' ? ['minute'] : ['millisecond']) {
        const config = resolveFieldConfig({
          kind,
          locale,
          granularity: granularity as 'minute' | 'millisecond',
        })
        // A complete starting value, so every typed number decides the value.
        const base = partsFromValue(
          config,
          kind === 'date'
            ? '2024-02-29'
            : kind === 'time'
              ? '12:30:15.250'
              : '2024-02-29T12:30:15.250',
        )!
        for (const type of config.types) {
          if (type === 'dayPeriod') {
            continue
          }
          const typed = type === 'year' ? LONG : SHORT
          for (const digits of typed) {
            // The locale's own digits, as a keyboard of that locale types them.
            const native = Array.from(digits)
              .map((digit) => formatFieldNumber(locale, Number(digit), 1))
              .join('')
            // Four-digit years from the full value only: the empty start adds nothing past three.
            const starts = digits.length > 3 ? [base] : [base, emptyFieldParts()]
            for (const start of starts) {
              const typedState = typeAll(config, start, type, native)
              const { buffer } = typedState
              // A half-typed segment counts on blur, which clamps the day as a finished one does.
              const result = buffer ? clampFieldDay(config, typedState.parts) : typedState.parts
              const number = result[type]
              const { min, max } = getSegmentBounds(config, type, result)
              if (number !== null) {
                expect(number >= min && number <= max).toBe(true)
              }
              if (result.day !== null) {
                expect(result.day).toBeLessThanOrEqual(getSegmentBounds(config, 'day', result).max)
              }
              expect(/^\d*$/.test(buffer)).toBe(true)
              const value = valueFromParts(config, result)
              if (value !== null) {
                if (kind === 'date') {
                  expect(parseDate(value)).not.toBe(null)
                } else if (kind === 'time') {
                  expect(parseTime(value)).not.toBe(null)
                } else {
                  expect(parseDateTime(value)).not.toBe(null)
                }
                expect(normalizeFieldValue(config, value)).toBe(value)
              }
            }
          }
        }
      }
    }
  })
})
