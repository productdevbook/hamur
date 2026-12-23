import type { ChangeEventDetails } from './events'

export type TruncatedTextTruncate = 'end' | 'middle'
export type TruncatedTextChangeReason = 'initial' | 'container-resize' | 'none'
export type TruncatedTextChangeEventDetails = ChangeEventDetails<TruncatedTextChangeReason>

export const TRUNCATED_TEXT_DEFAULTS = {
  truncate: 'end' as TruncatedTextTruncate,
  lines: 1,
  endLength: 8,
  focusable: true,
}

// Under a layout unit (1/64px, 1/60px in Firefox): browsers draw the ellipsis for a cut of one unit.
export const TRUNCATED_TEXT_TOLERANCE = 0.01

export interface InlineOverflowMeasure {
  textSize: number
  contentSize: number
  scrollSize: number
  clientSize: number
}

// scrollWidth and clientWidth are rounded apart, so only a difference above 1 proves a cut.
export function isInlineOverflowing(measure: InlineOverflowMeasure) {
  return (
    measure.textSize - measure.contentSize > TRUNCATED_TEXT_TOLERANCE ||
    measure.scrollSize - measure.clientSize > 1
  )
}

export interface BlockOverflowMeasure {
  scrollSize: number
  clientSize: number
  lineHeight: number
}

// A font taller than its line overflows the box with nothing cut; a cut hides a whole line.
export function isBlockOverflowing({ scrollSize, clientSize, lineHeight }: BlockOverflowMeasure) {
  if (!(clientSize > 0)) return false
  return scrollSize - clientSize > Math.max(1, lineHeight > 0 ? lineHeight / 2 : 0)
}

export function getTruncatedTextLines(lines: number | undefined) {
  return lines !== undefined && lines >= 2 ? Math.floor(lines) : 1
}

export interface TruncatedTextRuns {
  start: string
  end: string
}

let segmenter: Intl.Segmenter | null | undefined

function graphemesOf(text: string) {
  segmenter ??=
    typeof Intl !== 'undefined' && Intl.Segmenter
      ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
      : null
  return segmenter ? Array.from(segmenter.segment(text), (part) => part.segment) : Array.from(text)
}

export function splitTruncatedText(
  text: string,
  endLength: number = TRUNCATED_TEXT_DEFAULTS.endLength,
): TruncatedTextRuns {
  // One space for each control, so an offset in the runs is an offset in the text.
  const shown = text.replace(/[\t\n\r]/g, ' ')
  const count = Number.isFinite(endLength) ? Math.max(0, Math.floor(endLength)) : 0
  if (count === 0) return { start: shown, end: '' }
  const graphemes = graphemesOf(shown)
  if (graphemes.length <= count) return { start: shown, end: '' }
  const end = graphemes.slice(-count).join('')
  return { start: shown.slice(0, shown.length - end.length), end }
}

const END_STYLE =
  'display: block;min-width: 0;overflow: hidden;text-overflow: ellipsis;white-space: nowrap;'
const MIDDLE_STYLE = 'display: flex;min-width: 0;overflow: hidden;white-space: pre;'
const UNSELECTABLE = 'user-select: none;-webkit-user-select: none;'

// Browsers copy a line break between flex items, so the runs share a line and `space` keeps the end's room.
export const truncatedTextRunStyles = {
  whole:
    'flex: none;width: 1px;height: 1px;margin: 0 -1px 0 0;overflow: hidden;' +
    `clip-path: inset(50%);white-space: pre;${UNSELECTABLE}`,
  shown: 'flex: 0 1 auto;min-width: 0;white-space: pre;',
  start:
    'display: inline-block;max-width: 100%;overflow: hidden;text-overflow: ellipsis;' +
    'vertical-align: bottom;white-space: pre;',
  end: 'display: inline-block;width: 0;vertical-align: bottom;white-space: pre;',
  space: `flex: none;visibility: hidden;white-space: pre;${UNSELECTABLE}`,
} as const

export function getTruncatedTextStyle(middle: boolean, lines: number | undefined) {
  if (middle) return MIDDLE_STYLE
  const count = getTruncatedTextLines(lines)
  if (count === 1) return END_STYLE
  return (
    'display: -webkit-box;-webkit-box-orient: vertical;' +
    `-webkit-line-clamp: ${count};min-width: 0;overflow: hidden;` +
    'white-space: normal;overflow-wrap: break-word;'
  )
}

export interface TruncatedTextComputedStyle {
  display: string
  overflowX: string
  textOverflow: string
  whiteSpace: string
  lineClamp: string
}

const clips = (overflow: string) => overflow === 'hidden' || overflow === 'clip'

export function canTruncateText(style: TruncatedTextComputedStyle, lines: number | undefined) {
  if (!clips(style.overflowX) || style.display === 'inline' || style.display === 'contents') {
    return false
  }
  if (getTruncatedTextLines(lines) > 1) return Number(style.lineClamp) > 0
  return style.textOverflow !== 'clip' && /^(?:nowrap|pre)$/.test(style.whiteSpace)
}

export const TRUNCATED_TEXT_STYLE_WARNING =
  'TruncatedText: the computed style of a Text cannot cut its text, so long text overflows or ' +
  'wraps and the tooltip never opens. Do not override `display`, `overflow`, `text-overflow`, ' +
  '`white-space` or `-webkit-line-clamp` on the Text.'

export const TRUNCATED_TEXT_MIDDLE_WARNING =
  'TruncatedText: `truncate="middle"` needs a string, and this Text has other content, so it is ' +
  'cut at the end instead. Pass the string as the only child, or as the `text` prop.'

export const TRUNCATED_TEXT_LINES_WARNING =
  'TruncatedText: `lines` has no effect with `truncate="middle"`, which cuts a single line. ' +
  'Remove `lines`, or use `truncate="end"`.'
