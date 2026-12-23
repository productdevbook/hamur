import { describe, expect, it } from 'vitest'
import {
  backspaceSegment,
  clampFieldDay,
  clearSegment,
  compareFieldValues,
  dropHiddenParts,
  emptyFieldParts,
  fillFieldParts,
  formatFieldValueText,
  getFieldHiddenInput,
  getFieldSegmentAriaProps,
  getFieldSegments,
  getRangeError,
  getSegmentBounds,
  isFieldComplete,
  normalizeFieldValue,
  PAGE_AMOUNT,
  parsePastedValue,
  partsFromValue,
  resolveFieldConfig,
  setSegmentToBound,
  stepSegment,
  typeCharacter,
  valueFromParts,
} from '../src/dateField'
import type { FieldConfig, FieldEditableType, FieldParts } from '../src/dateField'
import { resolveDurationFieldConfig } from '../src/duration-field'
import type { DurationFieldConfigInput } from '../src/duration-field'

const HM = resolveDurationFieldConfig({})
const DHMS = resolveDurationFieldConfig({ largestUnit: 'days', granularity: 'second' })
const EMPTY = emptyFieldParts()

const partsOf = (config: FieldConfig, value: string) => partsFromValue(config, value)!
const row = (config: FieldConfig, value: string | null) =>
  getFieldSegments(config, value === null ? EMPTY : partsOf(config, value))
    .map((segment) => segment.text || segment.placeholder)
    .join('')

/** Types every character into `type`, moving on as the field does. */
function typeAll(config: FieldConfig, type: FieldEditableType, text: string, from = EMPTY) {
  let parts: FieldParts = from
  let buffer = ''
  let current: FieldEditableType | undefined = type
  for (const character of text) {
    if (!current) {
      break
    }
    const edit = typeCharacter(config, parts, current, buffer, character)
    parts = edit.parts
    buffer = edit.buffer
    if (edit.advance) {
      buffer = ''
      current = config.types[config.types.indexOf(current) + 1]
    }
  }
  return { parts, current }
}

describe('duration field: segments', () => {
  it.each<{ input: DurationFieldConfigInput; types: FieldEditableType[] }>([
    { input: {}, types: ['hour', 'minute'] },
    { input: { granularity: 'second' }, types: ['hour', 'minute', 'second'] },
    { input: { largestUnit: 'days', granularity: 'hour' }, types: ['day', 'hour'] },
    { input: { largestUnit: 'minutes' }, types: ['minute'] },
    { input: { largestUnit: 'seconds' }, types: ['second'] },
    { input: { largestUnit: 'minutes', granularity: 'hour' }, types: ['minute'] },
    { input: { step: 30 }, types: ['hour', 'minute', 'second'] },
    { input: { step: 0.5 }, types: ['hour', 'minute', 'second', 'millisecond'] },
    { input: { step: 30, granularity: 'minute' }, types: ['hour', 'minute'] },
  ])('$input has $types', ({ input, types }) => {
    expect(resolveDurationFieldConfig(input).types).toEqual(types)
  })

  it.each<{ input: DurationFieldConfigInput; type: FieldEditableType; amount: number }>([
    { input: { step: 900 }, type: 'minute', amount: 15 },
    { input: { step: 7200 }, type: 'hour', amount: 2 },
    { input: { step: 7200, largestUnit: 'minutes' }, type: 'minute', amount: 120 },
    { input: { step: 0.25 }, type: 'millisecond', amount: 250 },
    { input: { step: 5400 }, type: 'minute', amount: 1 },
  ])('$input moves the $type by $amount', ({ input, type, amount }) => {
    expect(resolveDurationFieldConfig(input).increments[type]).toBe(amount)
  })

  it.each<{ input: DurationFieldConfigInput; step: number | null }>([
    { input: { step: 900 }, step: 900 },
    { input: { step: 1 }, step: 1 },
    { input: { step: 90 }, step: null },
    { input: { step: 5400 }, step: null },
    { input: { step: 30, granularity: 'minute' }, step: null },
  ])('has the step $step for $input', ({ input, step }) => {
    expect(resolveDurationFieldConfig(input).step).toBe(step)
  })

  it('writes the unit words, the lower segments padded', () => {
    expect(row(HM, 'PT1H5M')).toBe('1 hr 05 min')
    expect(row(HM, null)).toBe('hh hr mm min')
    expect(row(DHMS, 'P1DT2H3M4S')).toBe('1 day 02 hr 03 min 04 sec')
    expect(row(DHMS, 'P2DT2H3M4S')).toBe('2 days 02 hr 03 min 04 sec')
    expect(row(resolveDurationFieldConfig({ unitDisplay: 'narrow' }), 'PT1H30M')).toBe('1h 30m')
  })

  it('writes separators without unit words', () => {
    const input = { unitDisplay: 'none', granularity: 'millisecond' } as const
    expect(row(resolveDurationFieldConfig(input), 'PT1H30M5.02S')).toBe('1:30:05.020')
    expect(row(resolveDurationFieldConfig({ ...input, locale: 'de-DE' }), 'PT1H')).toBe(
      '1:00:00,000',
    )
    expect(row(resolveDurationFieldConfig({ unitDisplay: 'none', locale: 'fi-FI' }), 'PT1H')).toBe(
      '1.00',
    )
  })

  it('writes the words and the digits of the locale', () => {
    expect(row(resolveDurationFieldConfig({ locale: 'de-DE' }), 'PT1H30M')).toBe('1 Std. 30 Min.')
    expect(row(resolveDurationFieldConfig({ locale: 'ja-JP' }), 'PT1H30M')).toBe('1 時間 30 分')
    expect(row(resolveDurationFieldConfig({ locale: 'ar-EG' }), 'PT5H30M')).toMatch(/^٥ .+ ٣٠ .+$/)
  })

  it.each([
    { locale: 'ar-EG' },
    { locale: 'he-IL' },
    { locale: 'sw-KE' },
    { locale: 'fr-FR' },
    { locale: 'en-US' },
  ])('keeps every segment in its place and one number per segment in $locale', ({ locale }) => {
    for (const unitDisplay of ['short', 'narrow'] as const) {
      const config = resolveDurationFieldConfig({ locale, largestUnit: 'days', unitDisplay })
      const order = getFieldSegments(config, EMPTY).map((segment) => segment.type)
      for (const days of [0, 1, 2, 3, 11, 100]) {
        const segments = getFieldSegments(config, partsOf(config, `P${days}DT${days % 24}H2M`))
        expect(segments.map((segment) => segment.type)).toEqual(order)
        const literals = segments.filter((segment) => !segment.editable)
        expect(literals.filter((segment) => /\p{Nd}/u.test(segment.text))).toEqual([])
        expect(literals.every((segment) => /\p{L}/u.test(segment.text))).toBe(true)
        expect(literals.some((segment) => /[\u00a0\u202f\u200f]/.test(segment.text))).toBe(false)
      }
    }
  })
})

describe('duration field: a plural without digits', () => {
  it('does not repeat the number in the word after it', () => {
    const config = resolveDurationFieldConfig({ locale: 'ar-EG', largestUnit: 'days' })
    const dual = new Intl.NumberFormat('ar-EG', {
      style: 'unit',
      unit: 'day',
      unitDisplay: 'short',
    })
    expect(dual.format(2)).not.toMatch(/\p{Nd}/u)
    expect(row(config, 'P2D')).not.toContain(dual.format(2))
    expect(row(config, 'P2D')).toMatch(/^٢ /)
  })
})

describe('duration field: the value', () => {
  it.each<{ input: DurationFieldConfigInput; value: string; canonical: string }>([
    { input: {}, value: 'PT90M', canonical: 'PT1H30M' },
    { input: {}, value: 'P2D', canonical: 'PT48H' },
    { input: { largestUnit: 'days' }, value: 'PT49H', canonical: 'P2DT1H' },
    { input: { largestUnit: 'minutes' }, value: 'PT1H30M', canonical: 'PT90M' },
    { input: { largestUnit: 'seconds' }, value: 'PT1M0.5S', canonical: 'PT60.5S' },
    { input: {}, value: 'PT0S', canonical: 'PT0S' },
  ])('$value is $canonical for $input', ({ input, value, canonical }) => {
    const config = resolveDurationFieldConfig(input)
    expect(normalizeFieldValue(config, value)).toBe(canonical)
    expect(valueFromParts(config, partsOf(config, value))).toBe(canonical)
  })

  it('rejects what is not a duration', () => {
    for (const value of ['P1M', 'P1W', '-PT1H', '01:30', '', undefined, 90]) {
      expect(normalizeFieldValue(HM, value)).toBe(null)
    }
  })

  it('counts an empty segment as 0 once another is filled, and is null only when all are empty', () => {
    const minutes = { ...EMPTY, minute: 30 }
    expect(valueFromParts(HM, minutes)).toBe('PT30M')
    expect(isFieldComplete(HM, minutes)).toBe(true)
    expect(valueFromParts(HM, EMPTY)).toBe(null)
    expect(isFieldComplete(HM, EMPTY)).toBe(false)
    expect(fillFieldParts(HM, minutes)).toMatchObject({ hour: 0, minute: 30 })
    expect(fillFieldParts(HM, EMPTY)).toBe(EMPTY)
  })

  it('leaves the empty segments of a time alone', () => {
    const time = resolveFieldConfig({ kind: 'time', hourCycle: 24 })
    const minutes = { ...EMPTY, minute: 30 }
    expect(fillFieldParts(time, minutes)).toBe(minutes)
    expect(isFieldComplete(time, minutes)).toBe(false)
  })

  it('keeps a finer precision in the value until an edit drops it', () => {
    const parts = partsOf(HM, 'PT1H30M15.5S')
    expect(valueFromParts(HM, parts)).toBe('PT1H30M15.5S')
    expect(valueFromParts(HM, dropHiddenParts(HM, parts))).toBe('PT1H30M')
  })

  it('does not clamp the days to a month', () => {
    const parts = partsOf(DHMS, 'P1500D')
    expect(clampFieldDay(DHMS, parts)).toBe(parts)
    expect(valueFromParts(DHMS, parts)).toBe('P1500D')
  })
})

describe('duration field: limits', () => {
  it.each<{ input: DurationFieldConfigInput; type: FieldEditableType; max: number }>([
    { input: {}, type: 'hour', max: 999 },
    { input: { max: 'PT24H' }, type: 'hour', max: 24 },
    { input: { max: 'PT90M' }, type: 'hour', max: 1 },
    { input: { max: 'P2D', largestUnit: 'minutes' }, type: 'minute', max: 2880 },
    { input: { max: 'nonsense' }, type: 'hour', max: 999 },
    { input: { max: 'PT24H' }, type: 'minute', max: 59 },
    { input: { largestUnit: 'days' }, type: 'hour', max: 23 },
  ])('the $type of $input ends at $max', ({ input, type, max }) => {
    expect(getSegmentBounds(resolveDurationFieldConfig(input), type, EMPTY)).toEqual({
      min: 0,
      max,
    })
  })

  it('compares durations, not their texts', () => {
    expect(compareFieldValues('duration', 'PT90M', 'PT1H30M')).toBe(0)
    expect(compareFieldValues('duration', 'PT9H', 'PT10H')).toBe(-1)
    expect(getRangeError('duration', 'PT9H', 'PT10H', undefined)).toBe('under')
    expect(getRangeError('duration', 'PT90M', undefined, 'PT1H')).toBe('over')
    expect(getRangeError('duration', 'PT0S', 'PT0S', 'PT0S')).toBe(null)
    expect(getRangeError('duration', null, 'PT1H', undefined)).toBe(null)
  })

  it('has a text hidden input whose message says what no native constraint can', () => {
    const hidden = (value: string | null) =>
      getFieldHiddenInput({
        config: resolveDurationFieldConfig({ max: 'PT2H', step: 900 }),
        value,
        started: false,
        min: 'PT15M',
        max: 'PT2H',
        labels: { outOfRange: '15 minutes to 2 hours' },
      })
    expect(hidden('PT1H')).toEqual({
      type: 'text',
      value: 'PT1H',
      min: undefined,
      max: undefined,
      step: undefined,
      message: '',
    })
    expect(hidden('PT3H').message).toBe('15 minutes to 2 hours')
    expect(hidden('PT5M').message).toBe('15 minutes to 2 hours')
    expect(hidden(null)).toMatchObject({ value: '', message: '' })
  })
})

describe('duration field: editing', () => {
  it('moves on from the top segment after three digits, or by the digits of max', () => {
    expect(typeAll(HM, 'hour', '12')).toMatchObject({ current: 'hour', parts: { hour: 12 } })
    expect(typeAll(HM, 'hour', '12345')).toMatchObject({
      current: undefined,
      parts: { hour: 123, minute: 45 },
    })
    const day = resolveDurationFieldConfig({ max: 'PT24H' })
    expect(typeAll(day, 'hour', '1230')).toMatchObject({ parts: { hour: 12, minute: 30 } })
    expect(typeAll(day, 'hour', '330')).toMatchObject({ parts: { hour: 3, minute: 30 } })
  })

  it.each<{ input: DurationFieldConfigInput; text: string; value: string; over: string }>([
    { input: { max: 'PT24H' }, text: '2530', value: 'PT25H30M', over: 'PT24H' },
    {
      input: { max: 'PT90M', largestUnit: 'minutes' },
      text: '120',
      value: 'PT120M',
      over: 'PT90M',
    },
    { input: { max: 'PT5M', largestUnit: 'minutes' }, text: '12', value: 'PT12M', over: 'PT5M' },
  ])('keeps the digits of $text above $over', ({ input, text, value, over }) => {
    const config = resolveDurationFieldConfig(input)
    const { parts } = typeAll(config, config.types[0], text)
    expect(valueFromParts(config, parts)).toBe(value)
    expect(getRangeError('duration', value, undefined, over)).toBe('over')
  })

  it.each([{ separator: ':' }, { separator: '.' }, { separator: ' ' }])(
    'moves on from a filled segment on "$separator"',
    ({ separator }) => {
      expect(typeAll(HM, 'hour', `1${separator}30`).parts).toMatchObject({ hour: 1, minute: 30 })
      expect(typeAll(HM, 'hour', separator).current).toBe('hour')
    },
  )

  it('takes a typed number above max, which the range check reports', () => {
    const config = resolveDurationFieldConfig({ max: 'PT3H' })
    const { parts } = typeAll(config, 'hour', '5')
    expect(valueFromParts(config, parts)).toBe('PT5H')
    expect(getRangeError('duration', 'PT5H', undefined, 'PT3H')).toBe('over')
  })

  it('wraps a lower segment without carrying', () => {
    expect(stepSegment(HM, partsOf(HM, 'PT1H59M'), 'minute', 1, EMPTY)).toMatchObject({
      hour: 1,
      minute: 0,
    })
    expect(stepSegment(HM, partsOf(HM, 'PT1H'), 'minute', -1, EMPTY)).toMatchObject({
      hour: 1,
      minute: 59,
    })
  })

  it('stops the top segment at its ends', () => {
    const page = PAGE_AMOUNT.hour
    expect(stepSegment(HM, partsOf(HM, 'PT998H'), 'hour', page, EMPTY).hour).toBe(999)
    expect(stepSegment(HM, partsOf(HM, 'PT2H'), 'hour', -page, EMPTY).hour).toBe(0)
    const parts = partsOf(HM, 'PT999H15S')
    expect(stepSegment(HM, parts, 'hour', 1, EMPTY)).toBe(parts)
  })

  it('steps a top number past its end down, never up or back to the end', () => {
    expect(stepSegment(HM, partsOf(HM, 'PT1500H'), 'hour', 1, EMPTY).hour).toBe(1500)
    expect(stepSegment(HM, partsOf(HM, 'PT1500H'), 'hour', -1, EMPTY).hour).toBe(1499)
  })

  it('goes to the ends of a segment, starts an empty one at 0, and clears by digits', () => {
    const config = resolveDurationFieldConfig({ max: 'PT24H' })
    expect(setSegmentToBound(config, EMPTY, 'hour', 'max').hour).toBe(24)
    expect(setSegmentToBound(config, EMPTY, 'minute', 'max').minute).toBe(59)
    expect(setSegmentToBound(config, partsOf(config, 'PT9H'), 'hour', 'min').hour).toBe(0)
    expect(stepSegment(config, EMPTY, 'minute', 1, EMPTY).minute).toBe(0)
    expect(backspaceSegment(HM, partsOf(HM, 'PT120H'), 'hour').parts.hour).toBe(12)
    const cleared = clearSegment(clearSegment(partsOf(HM, 'PT1H30M'), 'hour'), 'minute')
    expect(valueFromParts(HM, cleared)).toBe(null)
  })

  it.each<{ text: string; value: string | null; input?: DurationFieldConfigInput }>([
    { text: 'PT90M', value: 'PT1H30M' },
    { text: ' PT1H30M ', value: 'PT1H30M' },
    { text: '1:30', value: 'PT1H30M' },
    { text: '1 : 05', value: 'PT1H5M' },
    { text: '１:３０', value: 'PT1H30M' },
    { text: '90', value: 'PT90M', input: { largestUnit: 'minutes' } },
    { text: '1:02:03', value: 'PT1H2M3S', input: { granularity: 'second' } },
    { text: '1:90', value: null },
    { text: '25:00', value: null, input: { max: 'PT24H' } },
    { text: '1:02:03', value: null },
    { text: '90', value: null },
    { text: '30m 5s', value: null },
    { text: '1h 30m', value: null },
    { text: '1h30', value: null },
    { text: '-1:30', value: null },
    { text: 'P1W', value: null },
    { text: 'P1M2D', value: null },
    { text: '', value: null },
  ])('pastes "$text" as $value', ({ text, value, input }) => {
    const config = resolveDurationFieldConfig(input ?? {})
    const parts = parsePastedValue(config, text)
    expect(parts && valueFromParts(config, parts)).toBe(value)
  })
})

describe('duration field: names', () => {
  it('says the whole value, finer units included, and a zero in the finest unit', () => {
    expect(formatFieldValueText(HM, 'PT1H30M')).toBe('1 hour, 30 minutes')
    expect(formatFieldValueText(HM, 'PT1H15.5S')).toBe('1 hour, 15 seconds, 500 milliseconds')
    expect(formatFieldValueText(HM, 'PT0S')).toBe('0 minutes')
    expect(formatFieldValueText(DHMS, 'PT48H')).toBe('2 days')
    expect(formatFieldValueText(HM, null)).toBe('')
  })

  it('gives each segment its unit as its name and in its value text, its digits as its value', () => {
    const aria = (value: string | null, index: number) =>
      getFieldSegmentAriaProps({
        config: HM,
        parts: value === null ? EMPTY : partsOf(HM, value),
        segment: getFieldSegments(HM, value === null ? EMPTY : partsOf(HM, value)).filter(
          (segment) => segment.editable,
        )[index],
        role: 'spinbutton',
        labels: undefined,
        id: 'field-segment',
        labelledBy: 'label',
        describedBy: undefined,
        errorMessage: undefined,
        invalid: false,
        required: false,
        readOnly: false,
        disabled: false,
        isFirst: index === 0,
        isLast: index === 1,
        autoComplete: undefined,
      })
    expect(aria('PT1H30M', 0)).toMatchObject({
      'aria-label': 'hour',
      'aria-valuetext': '1 hour',
      'aria-valuenow': 1,
      'aria-valuemin': 0,
      'aria-valuemax': 999,
      inputMode: 'numeric',
      autoComplete: 'off',
      value: '1',
    })
    expect(aria('PT1H30M', 1)).toMatchObject({
      'aria-label': 'minute',
      'aria-valuetext': '30 minutes',
      'aria-valuemax': 59,
      value: '30',
    })
    expect(aria(null, 1)).toMatchObject({ 'aria-valuetext': 'Empty', 'aria-valuenow': undefined })
  })
})
