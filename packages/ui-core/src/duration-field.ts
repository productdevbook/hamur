import { emptyFieldParts, granularityFromStep, isFieldStarted } from './dateField'
import type {
  FieldConfig,
  FieldEditableType,
  FieldLayoutItem,
  FieldParts,
  TimeGranularity,
} from './dateField'
import {
  balanceDuration,
  DURATION_UNIT_MS,
  durationFromMilliseconds,
  durationToMilliseconds,
  formatDurationLong,
  formatDurationUnit,
  getDurationDecimalSeparator,
  getDurationSeparator,
  getDurationUnitParts,
} from './duration'
import type { DurationLargestUnit, DurationUnit } from './duration'

/**
 * Duration Field: a length of time in segments, as a kind of the segment engine in `dateField.ts`.
 * The value is an HTML duration string balanced to the largest unit, an empty segment counts as 0
 * once another is filled, and the top segment is bounded by `max` alone and does not wrap.
 */

export type DurationFieldUnitDisplay = 'short' | 'narrow' | 'none'

/** The largest number of the top segment without a `max`. */
export const DURATION_FIELD_TOP_MAX = 999

type DurationSegmentType = 'day' | 'hour' | 'minute' | 'second' | 'millisecond'

const SEGMENT_TYPES: readonly DurationSegmentType[] = [
  'day',
  'hour',
  'minute',
  'second',
  'millisecond',
]

const SEGMENT_MAX: Record<DurationSegmentType, number> = {
  day: DURATION_FIELD_TOP_MAX,
  hour: 23,
  minute: 59,
  second: 59,
  millisecond: 999,
}

/** A number whose plural is written with its digits in every locale tried, unlike 1 and 2. */
const REFERENCE_AMOUNT = 5

export interface DurationFieldConfigInput {
  locale?: string | undefined
  largestUnit?: DurationLargestUnit | undefined
  /** The finest segment shown; the largest unit when that is finer. */
  granularity?: TimeGranularity | undefined
  /** Seconds: a whole number of one segment's unit, within that segment. Another one has no effect. */
  step?: number | undefined
  /** A duration string, which bounds the top segment. */
  max?: string | undefined
  unitDisplay?: DurationFieldUnitDisplay | undefined
}

const unitOf = (type: FieldEditableType) => `${type}s` as DurationUnit

const segmentMs = (type: FieldEditableType) => DURATION_UNIT_MS[unitOf(type)]

/** Plain spaces and no direction marks: ICU builds differ on them between a server and a browser. */
const plain = (text: string) =>
  text.replace(/[\u00a0\u2009\u202f]/g, ' ').replace(/[\u200e\u200f\u061c]/g, '')

interface Affixes {
  before: string
  after: string
}

/** The text around the number of an amount with its unit; `null` when the locale writes no number. */
function readAffixes(
  value: number,
  type: FieldEditableType,
  display: 'short' | 'narrow',
  locale: string,
): Affixes | null {
  const parts = getDurationUnitParts(value, unitOf(type), display, locale)
  const integer = parts.findIndex((part) => part.type === 'integer')
  if (integer < 0) {
    return null
  }
  const join = (items: Intl.NumberFormatPart[]) => plain(items.map((part) => part.value).join(''))
  return { before: join(parts.slice(0, integer)), after: join(parts.slice(integer + 1)) }
}

/** The unit's words for `value`, on the side of the number the reference amount has them. */
function getAffixes(
  value: number,
  type: FieldEditableType,
  display: 'short' | 'narrow',
  locale: string,
): Affixes {
  const reference = readAffixes(REFERENCE_AMOUNT, type, display, locale) ?? {
    before: '',
    after: ` ${unitOf(type)}`,
  }
  const own = readAffixes(value, type, display, locale)
  return own && !own.before === !reference.before && !own.after === !reference.after
    ? own
    : reference
}

function buildLayout(
  types: readonly FieldEditableType[],
  parts: FieldParts,
  display: DurationFieldUnitDisplay,
  locale: string,
): FieldLayoutItem[] {
  const layout: FieldLayoutItem[] = []
  let literal = ''
  const flush = () => {
    if (literal !== '') {
      layout.push({ type: 'literal', text: literal })
      literal = ''
    }
  }
  for (const [index, type] of types.entries()) {
    if (display === 'none') {
      if (index > 0) {
        literal =
          type === 'millisecond'
            ? getDurationDecimalSeparator(locale)
            : getDurationSeparator(locale)
      }
      flush()
      layout.push({ type, text: '' })
      continue
    }
    const { before, after } = getAffixes(parts[type] ?? 0, type, display, locale)
    literal += (index > 0 ? ' ' : '') + before
    flush()
    layout.push({ type, text: '' })
    literal = after
  }
  flush()
  return layout
}

/** The configuration of a duration field: its segments, their limits and the rules of its value. */
export function resolveDurationFieldConfig(input: DurationFieldConfigInput): FieldConfig {
  const locale = input.locale ?? 'en-US'
  const largestUnit = input.largestUnit ?? 'hours'
  const display = input.unitDisplay ?? 'short'
  const top = largestUnit.slice(0, -1) as DurationSegmentType
  const start = SEGMENT_TYPES.indexOf(top)
  const end = Math.max(
    start,
    SEGMENT_TYPES.indexOf(input.granularity ?? granularityFromStep(input.step)),
  )
  const types = SEGMENT_TYPES.slice(start, end + 1)
  const finest = types[types.length - 1]
  let step: number | null = null

  const increments: Record<FieldEditableType, number> = {
    year: 1,
    month: 1,
    day: 1,
    hour: 1,
    minute: 1,
    second: 1,
    millisecond: 1,
    dayPeriod: 1,
  }
  if (input.step !== undefined) {
    const ms = Math.round(input.step * 1000)
    const stepped = types.find((type) => ms >= segmentMs(type) && ms % segmentMs(type) === 0)
    if (stepped && (stepped === top || ms / segmentMs(stepped) <= SEGMENT_MAX[stepped])) {
      increments[stepped] = ms / segmentMs(stepped)
      step = input.step
    }
  }

  const max = durationToMilliseconds(input.max)
  const topMax = max === null ? DURATION_FIELD_TOP_MAX : Math.floor(max / segmentMs(top))
  const getBounds = (type: FieldEditableType) => ({
    min: 0,
    max: type === top ? topMax : SEGMENT_MAX[type as DurationSegmentType],
  })

  const pads: Record<FieldEditableType, number> = {
    year: 4,
    month: 2,
    day: 2,
    hour: 2,
    minute: 2,
    second: 2,
    millisecond: 3,
    dayPeriod: 0,
    [top]: 1,
  }

  const partsFromValue = (value: unknown) => {
    const ms = durationToMilliseconds(value)
    if (ms === null) {
      return null
    }
    const units = balanceDuration(ms, largestUnit)
    const parts = emptyFieldParts()
    for (const type of SEGMENT_TYPES.slice(start)) {
      parts[type] = units[unitOf(type)]
    }
    return parts
  }

  const config: FieldConfig = {
    kind: 'duration',
    locale,
    hourCycle: 24,
    granularity: finest,
    step,
    increments,
    layout: buildLayout(types, emptyFieldParts(), display, locale),
    types,
    pad: pads,
    periods: ['', ''],
    rules: {
      stops: top,
      // Alone, the segment has no next one to move on to, so it takes digits past a short `max`.
      typingMax: types.length > 1 ? topMax : Math.max(topMax, DURATION_FIELD_TOP_MAX),
      partsFromValue,
      valueFromParts(parts) {
        if (!isFieldStarted(config, parts)) {
          return null
        }
        const ms = SEGMENT_TYPES.reduce(
          (sum, type) => sum + (parts[type] ?? 0) * segmentMs(type),
          0,
        )
        return durationFromMilliseconds(ms, largestUnit)
      },
      getBounds,
      getLayout: (parts) => buildLayout(types, parts, display, locale),
      parsePasted(text) {
        const parts = partsFromValue(text)
        if (parts) {
          return parts
        }
        const numbers = /^\d+(?:[\s\p{P}\p{S}]+\d+)*$/u.test(text) ? text.match(/\d+/g)! : []
        if (numbers.length !== types.length) {
          return null
        }
        const pasted = emptyFieldParts()
        for (const [index, type] of types.entries()) {
          const value = Number(numbers[index])
          if (value > getBounds(type).max) {
            return null
          }
          pasted[type] = value
        }
        return pasted
      },
      formatValue(value) {
        const ms = durationToMilliseconds(value)
        return ms === null
          ? ''
          : plain(
              formatDurationLong(balanceDuration(ms, largestUnit), locale, {
                milliseconds: true,
                zeroUnit: unitOf(finest),
              }),
            )
      },
      formatSegment: (type, value) =>
        plain(formatDurationUnit(value, unitOf(type), 'long', locale)),
    },
  }
  return config
}
