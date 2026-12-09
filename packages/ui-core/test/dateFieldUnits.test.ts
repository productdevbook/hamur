import { describe, expect, it } from 'vitest'
import {
  compareFieldValues,
  emptyFieldParts,
  formatFieldValueText,
  getFieldHiddenInput,
  getFieldSegmentAriaProps,
  getFieldSegmentAutoComplete,
  getFieldSegments,
  getPlaceholderParts,
  getRangeError,
  getSegmentPlaceholder,
  getSegmentValueText,
  normalizeFieldBound,
  normalizeFieldValue,
  parsePastedValue,
  partsFromValue,
  resolveFieldConfig,
  stepSegment,
  typeCharacter,
  valueFromParts,
} from '../src/dateField'
import type { FieldConfig, FieldEditableType, FieldParts } from '../src/dateField'

const MONTH = resolveFieldConfig({ kind: 'month', locale: 'en-US' })
const YEAR = resolveFieldConfig({ kind: 'year', locale: 'en-US' })
const DATE = resolveFieldConfig({ kind: 'date', locale: 'en-US' })

const parts = (values: Partial<FieldParts> = {}): FieldParts => ({
  ...emptyFieldParts(),
  ...values,
})

const layout = (config: FieldConfig) =>
  config.layout.map((item) => (item.type === 'literal' ? item.text : item.type))

function typeAll(config: FieldConfig, start: FieldParts, type: FieldEditableType, text: string) {
  let state = { parts: start, buffer: '', advance: false }
  for (const character of Array.from(text)) {
    state = typeCharacter(config, state.parts, type, state.buffer, character)
  }
  return state
}

describe('dateField units: layout', () => {
  it.each([{ locale: 'en-US' }, { locale: 'ja-JP' }, { locale: 'de-DE' }])(
    'lays a month field out as $locale does',
    ({ locale }) => {
      const expected = new Intl.DateTimeFormat(locale, {
        calendar: 'gregory',
        year: 'numeric',
        month: '2-digit',
        timeZone: 'UTC',
      })
        .formatToParts(Date.UTC(2026, 10, 1))
        .map((part) => (part.type === 'literal' ? part.value : part.type))
      expect(layout(resolveFieldConfig({ kind: 'month', locale }))).toEqual(expected)
    },
  )

  it('puts the year first in ja-JP', () => {
    expect(resolveFieldConfig({ kind: 'month', locale: 'ja-JP' }).types).toEqual(['year', 'month'])
  })

  it('gives a year field one year segment', () => {
    expect(layout(YEAR)).toEqual(['year'])
    expect(YEAR.types).toEqual(['year'])
  })

  it('shows no time segments and reads the unit as the granularity', () => {
    expect(MONTH.types).toEqual(['month', 'year'])
    expect(MONTH.granularity).toBe('month')
    expect(YEAR.granularity).toBe('year')
  })

  it.each([
    { name: 'month', type: 'month' as const, english: 'mm', other: '––' },
    { name: 'year', type: 'year' as const, english: 'yyyy', other: '––––' },
  ])('uses the $name placeholder of DateField', ({ type, english, other }) => {
    expect(getSegmentPlaceholder(MONTH, type)).toBe(english)
    expect(
      getSegmentPlaceholder(resolveFieldConfig({ kind: 'month', locale: 'de-DE' }), type),
    ).toBe(other)
  })

  it('shows the year in the locale digits', () => {
    const config = resolveFieldConfig({ kind: 'year', locale: 'ar-EG' })
    const [segment] = getFieldSegments(config, parts({ year: 2026 }))
    expect(segment.text).toBe(new Intl.NumberFormat('ar-EG', { useGrouping: false }).format(2026))
  })
})

describe('dateField units: values', () => {
  it.each([
    { value: '2026-11', expected: { year: 2026, month: 11 } },
    { value: '0999-01', expected: { year: 999, month: 1 } },
  ])('reads the month $value', ({ value, expected }) => {
    expect(partsFromValue(MONTH, value)).toEqual(parts(expected))
  })

  it.each([
    { value: '2026-11-07' },
    { value: '02026-11' },
    { value: '2026-13' },
    { value: '2026' },
    { value: '10000-01' },
  ])('rejects $value as a month value', ({ value }) => {
    expect(partsFromValue(MONTH, value)).toBeNull()
    expect(normalizeFieldValue(MONTH, value)).toBeNull()
  })

  it.each([{ value: '2026' }, { value: '0999' }])('reads the year $value', ({ value }) => {
    expect(normalizeFieldValue(YEAR, value)).toBe(value)
  })

  it.each([
    { value: '999' },
    { value: '0000' },
    { value: '02026' },
    { value: '26' },
    { value: '2026-11' },
  ])('rejects $value as a year value', ({ value }) => {
    expect(normalizeFieldValue(YEAR, value)).toBeNull()
  })

  it('reads a runtime number as a year', () => {
    expect(normalizeFieldValue(YEAR, 2026)).toBe('2026')
    expect(normalizeFieldValue(YEAR, 999)).toBe('0999')
    expect(normalizeFieldValue(YEAR, 20.5)).toBeNull()
    expect(normalizeFieldValue(MONTH, 2026)).toBeNull()
  })

  it('writes complete parts as the canonical string, zero-padded', () => {
    expect(valueFromParts(MONTH, parts({ year: 2026, month: 3 }))).toBe('2026-03')
    expect(valueFromParts(MONTH, parts({ year: 999, month: 3 }))).toBe('0999-03')
    expect(valueFromParts(YEAR, parts({ year: 26 }))).toBe('0026')
    expect(valueFromParts(MONTH, parts({ year: 2026 }))).toBeNull()
    expect(valueFromParts(YEAR, parts({ year: 0 }))).toBeNull()
  })

  it('compares months and years', () => {
    expect(compareFieldValues('month', '2026-03', '2026-11')).toBeLessThan(0)
    expect(compareFieldValues('year', '2026', '0999')).toBeGreaterThan(0)
  })

  it('names the value for the group', () => {
    const month = new Intl.DateTimeFormat('en-US', {
      calendar: 'gregory',
      year: 'numeric',
      month: 'long',
      timeZone: 'UTC',
    }).format(Date.UTC(2026, 10, 1))
    expect(formatFieldValueText(MONTH, '2026-11')).toBe(month)
    expect(formatFieldValueText(YEAR, '2026')).toBe('2026')
  })

  it('gives the month segment its name as the value text', () => {
    expect(getSegmentValueText(MONTH, parts({ month: 11 }), 'month', undefined)).toBe('November')
  })
})

describe('dateField units: typing', () => {
  it('advances after two month digits and four year digits', () => {
    expect(typeAll(MONTH, parts(), 'month', '11')).toMatchObject({ advance: true })
    expect(typeAll(MONTH, parts(), 'month', '1')).toMatchObject({ advance: false, buffer: '1' })
    expect(typeAll(MONTH, parts(), 'year', '2026')).toMatchObject({ advance: true })
  })

  it('keeps a short year as typed, so a blur commits it zero-padded', () => {
    const typed = typeAll(YEAR, parts(), 'year', '999')
    expect(typed).toMatchObject({ advance: false, buffer: '999' })
    expect(valueFromParts(YEAR, typed.parts)).toBe('0999')
  })

  it('picks a month by its name', () => {
    expect(typeCharacter(MONTH, parts(), 'month', '', 'n').parts.month).toBe(11)
  })

  it('wraps the month on Up and Down', () => {
    const placeholder = getPlaceholderParts(MONTH, undefined, '2026-11-07')
    expect(stepSegment(MONTH, parts({ month: 12 }), 'month', 1, placeholder).month).toBe(1)
    expect(stepSegment(MONTH, parts(), 'month', 1, placeholder).month).toBe(11)
    expect(
      stepSegment(YEAR, parts(), 'year', 1, getPlaceholderParts(YEAR, undefined, '2026-11-07'))
        .year,
    ).toBe(2026)
  })

  it('starts from no time segments', () => {
    const placeholder = getPlaceholderParts(MONTH, undefined, '2026-11-07')
    expect(placeholder.hour).toBeNull()
    expect(getPlaceholderParts(MONTH, '2025-02', '2026-11-07')).toEqual(
      parts({ year: 2025, month: 2 }),
    )
  })
})

describe('dateField units: paste', () => {
  it.each([
    { text: '11/2026', expected: { year: 2026, month: 11 } },
    { text: '2026-11', expected: { year: 2026, month: 11 } },
    { text: '2026-11-07', expected: { year: 2026, month: 11 } },
    { text: 'Nov 2026', expected: { year: 2026, month: 11 } },
    { text: 'November 2026', expected: { year: 2026, month: 11 } },
    { text: '١١/٢٠٢٦', expected: { year: 2026, month: 11 } },
  ])('reads $text in a month field', ({ text, expected }) => {
    expect(parsePastedValue(MONTH, text)).toEqual(parts(expected))
  })

  it('reads the numbers in the field segment order', () => {
    const config = resolveFieldConfig({ kind: 'month', locale: 'ja-JP' })
    expect(parsePastedValue(config, '2026/11')).toEqual(parts({ year: 2026, month: 11 }))
  })

  it.each([
    { text: 'abc' },
    { text: '11/26' },
    { text: '13/2026' },
    { text: 'Nov' },
    { text: '2026-02-30' },
  ])('rejects $text in a month field', ({ text }) => {
    expect(parsePastedValue(MONTH, text)).toBeNull()
  })

  it.each([
    { text: '2026', expected: 2026 },
    { text: '٢٠٢٦', expected: 2026 },
    { text: '0999', expected: 999 },
  ])('reads $text in a year field', ({ text, expected }) => {
    expect(parsePastedValue(YEAR, text)).toEqual(parts({ year: expected }))
  })

  it.each([{ text: 'x' }, { text: '26' }, { text: '0000' }, { text: '2026-11' }])(
    'rejects $text in a year field',
    ({ text }) => {
      expect(parsePastedValue(YEAR, text)).toBeNull()
    },
  )
})

describe('dateField units: bounds', () => {
  it.each([
    { text: '2026-03-15', edge: 'min' as const, expected: '2026-03' },
    { text: '2026-03', edge: 'min' as const, expected: '2026-03' },
    { text: '2020', edge: 'min' as const, expected: '2020-01' },
    { text: '2026', edge: 'max' as const, expected: '2026-12' },
    { text: '26', edge: 'max' as const, expected: null },
  ])('reads the month $edge $text', ({ text, edge, expected }) => {
    expect(normalizeFieldBound(MONTH, text, edge)).toBe(expected)
  })

  it.each([
    { text: '2026-03-15', expected: '2026' },
    { text: '2026-03', expected: '2026' },
    { text: '0999', expected: '0999' },
    { text: '999', expected: null },
  ])('reads the year bound $text', ({ text, expected }) => {
    expect(normalizeFieldBound(YEAR, text, 'min')).toBe(expected)
  })

  it('keeps the date kinds reading their own bounds', () => {
    expect(normalizeFieldBound(DATE, '2026', 'min')).toBeNull()
    expect(normalizeFieldBound(DATE, '2026-03-15', 'min')).toBe('2026-03-15')
  })

  it('reports a month outside the bounds in any form', () => {
    expect(getRangeError('month', '2026-02', '2026-03-15', undefined)).toBe('under')
    expect(getRangeError('month', '2026-03', '2026-03-15', undefined)).toBeNull()
    expect(getRangeError('month', '2027-01', undefined, '2026')).toBe('over')
    expect(getRangeError('month', '2026-12', undefined, '2026')).toBeNull()
    expect(getRangeError('year', '2027', undefined, '2026-11')).toBe('over')
    expect(getRangeError('year', '1989', '1990', undefined)).toBe('under')
  })
})

describe('dateField units: hidden input', () => {
  it('is a month input with month bounds', () => {
    expect(
      getFieldHiddenInput({
        config: MONTH,
        value: '2026-11',
        started: false,
        min: '2026-01-15',
        max: '2027',
        labels: undefined,
      }),
    ).toEqual({
      type: 'month',
      value: '2026-11',
      min: '2026-01',
      max: '2027-12',
      step: undefined,
      message: '',
    })
  })

  it('is a number input with integer bounds and step 1, the value as written', () => {
    expect(
      getFieldHiddenInput({
        config: YEAR,
        value: '0999',
        started: false,
        min: '0990',
        max: '2026-11',
        labels: undefined,
      }),
    ).toEqual({ type: 'number', value: '0999', min: '990', max: '2026', step: 1, message: '' })
  })

  it('tells a partial month as incomplete', () => {
    expect(
      getFieldHiddenInput({
        config: MONTH,
        value: null,
        started: true,
        min: undefined,
        max: undefined,
        labels: { incomplete: 'Fill it' },
      }).message,
    ).toBe('Fill it')
  })
})

describe('dateField units: autocomplete', () => {
  it.each([
    {
      kind: 'month' as const,
      type: 'month' as const,
      autoComplete: 'bday' as const,
      expected: 'bday-month',
    },
    {
      kind: 'month' as const,
      type: 'year' as const,
      autoComplete: 'bday' as const,
      expected: 'bday-year',
    },
    {
      kind: 'month' as const,
      type: 'month' as const,
      autoComplete: 'cc-exp' as const,
      expected: 'cc-exp-month',
    },
    {
      kind: 'year' as const,
      type: 'year' as const,
      autoComplete: 'cc-exp' as const,
      expected: 'cc-exp-year',
    },
    { kind: 'year' as const, type: 'year' as const, autoComplete: 'off' as const, expected: 'off' },
    {
      kind: 'date' as const,
      type: 'day' as const,
      autoComplete: 'bday' as const,
      expected: 'bday-day',
    },
    {
      kind: 'date' as const,
      type: 'month' as const,
      autoComplete: 'cc-exp' as const,
      expected: 'off',
    },
  ])(
    'gives the $kind field $autoComplete on $type: $expected',
    ({ kind, type, autoComplete, expected }) => {
      expect(getFieldSegmentAutoComplete(kind, type, autoComplete)).toBe(expected)
    },
  )

  it('writes the token on the segment', () => {
    const segment = getFieldSegments(MONTH, parts())[0]
    const props = getFieldSegmentAriaProps({
      config: MONTH,
      parts: parts(),
      segment,
      role: 'spinbutton',
      labels: undefined,
      id: undefined,
      labelledBy: undefined,
      describedBy: undefined,
      errorMessage: undefined,
      invalid: false,
      required: false,
      readOnly: false,
      disabled: false,
      isFirst: true,
      isLast: false,
      autoComplete: 'cc-exp',
    })
    expect(props.autoComplete).toBe('cc-exp-month')
    expect(props['aria-label']).toBe('month')
  })
})
