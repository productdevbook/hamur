import { getFormatter } from './range'

/**
 * The pure decisions of RollingNumber: the places of a formatted number, which of them roll from
 * one value to the next, in what direction, and what is left once they have. Nothing here reads the
 * DOM or the clock.
 */

export type RollingNumberTrend = 'auto' | 'up' | 'down'
export type RollingNumberDirection = 'up' | 'down'

export const ROLLING_NUMBER_DEFAULTS = {
  trend: 'auto' as RollingNumberTrend,
  animated: true,
  announce: false,
  announceDelay: 1000,
}

export interface RollingNumberState {
  /** Whether glyphs are moving. */
  changing: boolean
  /** Where the number goes while `changing`. */
  direction: RollingNumberDirection | undefined
}

/** A part of the number that does not roll: a sign, a currency, a separator. */
export interface RollingNumberText {
  readonly kind: 'text'
  readonly key: string
  /** The `Intl` part type. */
  readonly type: string
  readonly text: string
  /** Whether it is no longer in the number and stays until the digits around it have left. */
  readonly leaving: boolean
}

export interface RollingNumberGlyph {
  /** Unique in its digit; the glyph that takes another's place has a new one. */
  readonly id: number
  readonly text: string
  readonly status: 'starting' | 'ending' | undefined
  /** Whether it lies over the glyph that takes its place, which gives the digit its size. */
  readonly over: boolean
}

export interface RollingNumberDigit {
  readonly kind: 'digit'
  readonly key: string
  readonly type: 'integer' | 'fraction'
  /** 0 for the rightmost digit. */
  readonly position: number
  readonly changing: boolean
  /** The outgoing glyph, if any, then the current one; a digit that leaves has no current one. */
  readonly glyphs: readonly RollingNumberGlyph[]
}

export type RollingNumberPlace = RollingNumberText | RollingNumberDigit

/** What is drawn: `before` the digit run, the run itself (`number`) and `after` it. */
export interface RollingNumberView extends RollingNumberState {
  /** The whole formatted number. */
  readonly text: string
  /** Whether it is drawn as one text in the page's direction, with no places and no movement. */
  readonly plain: boolean
  readonly before: readonly RollingNumberText[]
  readonly number: readonly RollingNumberPlace[]
  readonly after: readonly RollingNumberText[]
}

const RUN_TYPES = new Set(['integer', 'group', 'decimal', 'fraction'])

/**
 * Bidi controls and right-to-left letters, whose order a browser works out over the whole string.
 * The Arabic digits, percent sign and separators are not among them: those run left to right.
 */
const BIDI_TEXT =
  /[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]|(?![\u0660-\u066c\u06f0-\u06f9])[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc\u{10800}-\u{10fff}\u{1e800}-\u{1efff}]/u

const createText = (key: string, type: string, text: string): RollingNumberText => ({
  kind: 'text',
  key,
  type,
  text,
  leaving: false,
})

/** The parts outside the run, keyed by type and occurrence. */
function createTexts(parts: readonly Intl.NumberFormatPart[]) {
  const seen: Record<string, number> = {}
  return parts.map(({ type, value }) => {
    const index = (seen[type] = (seen[type] ?? -1) + 1)
    return createText(`${type}:${index}`, type, value)
  })
}

/** The rank of a place in the run: the larger units first. Its key says the same. */
function getRank({ type, key }: { type: string; key: string }) {
  const index = Number(key.slice(key.indexOf(':') + 1))
  if (type === 'integer') return -2 * index
  if (type === 'group') return 1 - 2 * index
  return type === 'decimal' ? 1 : 2 + index
}

const setPositions = (places: readonly RollingNumberPlace[]): RollingNumberPlace[] => {
  let position = places.filter((place) => place.kind === 'digit').length
  return places.map((place) => {
    if (place.kind === 'text') return place
    position -= 1
    return place.position === position ? place : { ...place, position }
  })
}

/**
 * The run's places: an integer digit is keyed by its distance from the decimal separator and a
 * group separator by the digits after it, so 99 and 100 share the tens and the ones; a fraction
 * digit by its distance on the other side.
 */
function createRun(parts: readonly Intl.NumberFormatPart[]) {
  const places: RollingNumberPlace[] = []
  let left = 0
  for (const { type, value } of parts) {
    if (type === 'integer') left += Array.from(value).length
  }
  let fraction = 0
  for (const { type, value } of parts) {
    if (type === 'integer' || type === 'fraction') {
      for (const text of value) {
        const index = type === 'integer' ? (left -= 1) : fraction++
        places.push({
          kind: 'digit',
          key: `${type}:${index}`,
          type,
          position: 0,
          changing: false,
          glyphs: [{ id: 0, text, status: undefined, over: false }],
        })
      }
    } else places.push(createText(`${type}:${type === 'group' ? left : 0}`, type, value))
  }
  return setPositions(places)
}

const views = new WeakMap<Intl.NumberFormat, { value: number; view: RollingNumberView }>()

/** The value at rest, as `Intl.NumberFormat` formats it; the same object while asked again. */
export function getRollingNumberView(
  value: number,
  locale?: Intl.LocalesArgument,
  format?: Intl.NumberFormatOptions,
): RollingNumberView {
  const formatter = getFormatter(locale, format)
  const last = views.get(formatter)
  if (last && Object.is(last.value, value)) return last.view
  const parts = formatter.formatToParts(value)
  const text = parts.map((part) => part.value).join('')
  const rest = { text, changing: false, direction: undefined }
  let view: RollingNumberView
  if (BIDI_TEXT.test(text)) {
    const before = [createText('literal:0', 'literal', text)]
    view = { ...rest, plain: true, before, number: [], after: [] }
  } else {
    const found = parts.findIndex((part) => RUN_TYPES.has(part.type))
    const start = found < 0 ? parts.length : found
    let end = start
    while (end < parts.length && RUN_TYPES.has(parts[end].type)) end += 1
    view = {
      ...rest,
      plain: false,
      before: createTexts(parts.slice(0, start)),
      number: createRun(parts.slice(start, end)),
      after: createTexts(parts.slice(end)),
    }
  }
  views.set(formatter, { value, view })
  return view
}

/** Where a change goes: `trend`, or by `auto` the sign of the change. */
export function getRollingNumberDirection(
  previous: number,
  next: number,
  trend: RollingNumberTrend,
): RollingNumberDirection {
  if (trend !== 'auto') return trend
  return next < previous ? 'down' : 'up'
}

const isDigit = (place: RollingNumberPlace | undefined): place is RollingNumberDigit =>
  place?.kind === 'digit'

/** The glyph a digit shows, without the one on its way out. */
const getCurrentGlyph = (digit: RollingNumberDigit) => {
  const glyph = digit.glyphs.at(-1)!
  return glyph.status === 'ending' ? undefined : glyph
}

function enterGlyph(digit: RollingNumberDigit, previous: RollingNumberDigit | undefined) {
  const { text } = digit.glyphs[0]
  const last = previous?.glyphs.at(-1)
  if (previous && last!.status !== 'ending' && last!.text === text) return previous
  const next: RollingNumberGlyph = {
    id: (last?.id ?? 0) + 1,
    text,
    status: 'starting',
    over: false,
  }
  const glyphs = last ? [{ ...last, status: 'ending' as const, over: true }, next] : [next]
  return { ...digit, changing: true, glyphs }
}

function leaveDigit(digit: RollingNumberDigit): RollingNumberDigit {
  const glyph = getCurrentGlyph(digit)
  return glyph
    ? { ...digit, changing: true, glyphs: [{ ...glyph, status: 'ending', over: false }] }
    : digit
}

/**
 * The view on the way from `view` to `next`, a view at rest: a digit that differs gets the new
 * glyph beside the old one, one that is no longer there leaves, and a separator goes with the last
 * of its digits. A change during a roll drops the older of two glyphs. Without a digit that differs,
 * without digits, or when either is drawn as one text, nothing new moves.
 */
export function rollRollingNumber(
  view: RollingNumberView,
  next: RollingNumberView,
  direction: RollingNumberDirection,
): RollingNumberView {
  if (!view.number.length || !next.number.length) return next
  const previous = new Map(view.number.map((place) => [place.key, place]))
  let started = false
  const places = next.number.map((place): RollingNumberPlace => {
    const before = previous.get(place.key)
    previous.delete(place.key)
    if (!isDigit(place)) return place
    const digit = enterGlyph(place, isDigit(before) ? before : undefined)
    started ||= digit !== before
    return digit
  })
  for (const place of previous.values()) {
    const left = isDigit(place) ? leaveDigit(place) : { ...place, leaving: true }
    started ||= isDigit(place) && left !== place
    places.push(left)
  }
  places.sort((a, b) => getRank(a) - getRank(b))
  return settle({
    ...next,
    number: places,
    direction: started ? direction : view.direction,
  })
}

/** Whether a digit leaves among those from `index` to the next separator. */
function hasLeavingDigit(places: readonly RollingNumberPlace[], index: number, step: 1 | -1) {
  for (let at = index + step; ; at += step) {
    const place = places[at]
    if (!isDigit(place)) return false
    if (!getCurrentGlyph(place)) return true
  }
}

/**
 * Drops each leaving separator once its own digits have left (the group before it, or the
 * fraction), and says whether anything still moves.
 */
function settle(view: RollingNumberView): RollingNumberView {
  const number = setPositions(
    view.number.filter(
      (place, index) =>
        isDigit(place) ||
        !place.leaving ||
        hasLeavingDigit(view.number, index, place.type === 'decimal' ? 1 : -1),
    ),
  )
  const changing = number.some((place) => isDigit(place) && place.changing)
  return { ...view, number, changing, direction: changing ? view.direction : undefined }
}

/** The view a frame later: the new glyphs move from their starting style. */
export function startRollingNumber(view: RollingNumberView): RollingNumberView {
  return {
    ...view,
    number: view.number.map((place) =>
      isDigit(place) && place.glyphs.at(-1)!.status === 'starting'
        ? {
            ...place,
            glyphs: place.glyphs.map((glyph) =>
              glyph.status === 'starting' ? { ...glyph, status: undefined } : glyph,
            ),
          }
        : place,
    ),
  }
}

/** The view once the glyphs of the digit `key` have finished: the old one is gone. */
export function finishRollingNumberDigit(view: RollingNumberView, key: string): RollingNumberView {
  const number = view.number.flatMap((place): RollingNumberPlace[] => {
    if (place.key !== key || !isDigit(place)) return [place]
    const glyph = getCurrentGlyph(place)
    return glyph ? [{ ...place, changing: false, glyphs: [{ ...glyph, status: undefined }] }] : []
  })
  return settle({ ...view, number })
}
