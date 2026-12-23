import { REASONS } from './events'
import type { ChangeEventDetails } from './events'
import {
  DEFAULT_MENTION_INPUT_LABELS,
  getMentionInputInputAria,
  getMentionInputQuery,
  isMentionInputBoundary,
} from './mention-input'
import type {
  MentionInputLabels,
  MentionInputNormalizedTrigger,
  MentionInputQuery,
  MentionInputTrigger,
} from './mention-input'
import type { Props, StateAttributesMapping } from './props'

export interface TokenFieldTextSegment {
  type: 'text'
  text: string
}

export interface TokenFieldToken {
  type: 'token'
  /** The visible text, which is also what the token reads and copies as. */
  text: string
  /** What the token is, for styling: `data-kind` on its element. */
  kind?: string | undefined
  /** The app's data. After a paste it is what the clipboard held, so treat it as untrusted. */
  value?: unknown
}

export type TokenFieldSegment = TokenFieldTextSegment | TokenFieldToken

/** The content in order. A token counts as one position, a text as its UTF-16 length. */
export type TokenFieldValue = readonly TokenFieldSegment[]

export interface TokenFieldSelection {
  anchor: number
  focus: number
}

export type TokenFieldTriggerProp = string | readonly (string | MentionInputTrigger)[] | null

/** The query the caret is in; `trigger` is empty when the field has no trigger. */
export type TokenFieldQuery = MentionInputQuery

export type TokenFieldChangeReason =
  | typeof REASONS.inputChange
  | typeof REASONS.inputPaste
  | typeof REASONS.itemPress
  | typeof REASONS.imperativeAction
  | typeof REASONS.escapeKey
  | typeof REASONS.focusOut
  | typeof REASONS.outsidePress
  | typeof REASONS.none

export type TokenFieldChangeEventDetails = ChangeEventDetails<TokenFieldChangeReason>

export type TokenFieldSubmitEventDetails = ChangeEventDetails<typeof REASONS.keyboard>

export interface TokenFieldInsertEventDetails extends Omit<
  ChangeEventDetails<typeof REASONS.itemPress>,
  'trigger'
> {
  trigger: string
  start: number
  end: number
  /** What replaces the query: one token, or text, and the suffix. */
  segments: TokenFieldValue
}

/** What `itemToToken` returns for a token. */
export type TokenFieldTokenInit = Omit<TokenFieldToken, 'type'> & { type?: 'token' | undefined }

export interface TokenFieldActions {
  insertToken(token: TokenFieldTokenInit): void
  insertText(text: string): void
  insertTrigger(trigger?: string): void
  clear(): void
  undo(): void
  redo(): void
  close(): void
  unmount(): void
}

export interface TokenFieldLabels extends MentionInputLabels {
  token: (text: string) => string
  removed: (text: string) => string
}

export interface TokenFieldRootState {
  value: TokenFieldValue
  query: TokenFieldQuery | null
  trigger: string | null
  open: boolean
  empty: boolean
  focused: boolean
  composing: boolean
  disabled: boolean
  readOnly: boolean
  required: boolean
}

export const DEFAULT_TOKEN_FIELD_LABELS: TokenFieldLabels = {
  ...DEFAULT_MENTION_INPUT_LABELS,
  token: (text) => `${text}, token`,
  removed: (text) => `${text} removed`,
}

export function getTokenFieldLabels(
  labels: Partial<TokenFieldLabels> | undefined,
): TokenFieldLabels {
  const given = Object.entries(labels ?? {}).filter(([, label]) => label !== undefined)
  return { ...DEFAULT_TOKEN_FIELD_LABELS, ...Object.fromEntries(given) }
}

export const EMPTY_TOKEN_FIELD_VALUE: TokenFieldValue = []

const lengthOf = (segment: TokenFieldSegment) =>
  segment.type === 'token' ? 1 : segment.text.length

const isNormalized = (value: TokenFieldValue) =>
  value.every(
    (segment, index) =>
      segment.type === 'token' || (segment.text !== '' && value[index - 1]?.type !== 'text'),
  )

/** The value without empty texts and with adjacent texts joined; the same value when it is so already. */
export function normalizeTokenFieldValue(value: TokenFieldValue): TokenFieldValue {
  if (isNormalized(value)) return value
  const next: TokenFieldSegment[] = []
  for (const segment of value) {
    const last = next.at(-1)
    if (segment.type === 'token') next.push(segment)
    else if (segment.text === '') continue
    else if (last?.type === 'text') next[next.length - 1] = textOf(last.text + segment.text)
    else next.push(segment)
  }
  return next
}

const textOf = (text: string): TokenFieldTextSegment => ({ type: 'text', text })

export const createTokenFieldToken = (token: TokenFieldTokenInit): TokenFieldToken => ({
  ...token,
  type: 'token',
})

export const isTokenFieldToken = (segment: TokenFieldSegment): segment is TokenFieldToken =>
  segment.type === 'token'

/** The positions of the value. */
export function getTokenFieldLength(value: TokenFieldValue) {
  return value.reduce((length, segment) => length + lengthOf(segment), 0)
}

/** The value as plain text, each token as its text. */
export function getTokenFieldText(value: TokenFieldValue) {
  return value.map((segment) => segment.text).join('')
}

/** Text from outside: one kind of line break, and none (a space) in a single-line field. */
export function normalizeTokenFieldText(text: string, multiline: boolean) {
  const lines = text.replace(/\r\n?/g, '\n')
  return multiline ? lines : lines.replaceAll('\n', ' ')
}

/** The value with every text and token text through `normalizeTokenFieldText`. */
export function foldTokenFieldValue(value: TokenFieldValue, multiline: boolean): TokenFieldValue {
  return value.map((segment) => {
    const text = normalizeTokenFieldText(segment.text, multiline && segment.type === 'text')
    return text === segment.text ? segment : { ...segment, text }
  })
}

export function sliceTokenField(
  value: TokenFieldValue,
  start: number,
  end: number,
): TokenFieldValue {
  const slice: TokenFieldSegment[] = []
  let position = 0
  for (const segment of value) {
    const from = Math.max(start - position, 0)
    const to = Math.min(end - position, lengthOf(segment))
    if (from < to) {
      slice.push(
        segment.type === 'token' || (from === 0 && to === segment.text.length)
          ? segment
          : textOf(segment.text.slice(from, to)),
      )
    }
    position += lengthOf(segment)
  }
  return slice
}

/** `value` with `start` to `end` replaced, and the caret after what was inserted. */
export function replaceTokenFieldRange(
  value: TokenFieldValue,
  start: number,
  end: number,
  insert: TokenFieldValue,
): { value: TokenFieldValue; caret: number } {
  return {
    value: normalizeTokenFieldValue([
      ...sliceTokenField(value, 0, start),
      ...insert,
      ...sliceTokenField(value, end, getTokenFieldLength(value)),
    ]),
    caret: start + getTokenFieldLength(insert),
  }
}

/** Whether a range holds a token or a line break, which the browser does not edit by itself. */
export function hasTokenFieldStructure(value: TokenFieldValue, start: number, end: number) {
  return sliceTokenField(value, start, end).some(
    (segment) => segment.type === 'token' || segment.text.includes('\n'),
  )
}

/** The run of text a position is in or at the edge of: from the token before it to the next one. */
export function getTokenFieldRun(value: TokenFieldValue, position: number) {
  let start = 0
  let text = ''
  let at = 0
  for (const segment of value) {
    if (segment.type === 'token') {
      if (at >= position) break
      start = at + 1
      text = ''
    } else {
      text = segment.text
    }
    at += lengthOf(segment)
  }
  return { start, end: start + text.length, text }
}

function getTokenAt(value: TokenFieldValue, position: number): TokenFieldToken | null {
  const segment = sliceTokenField(value, position, position + 1)[0]
  return segment?.type === 'token' ? segment : null
}

// Compared as data: a framework's store may give the value back as proxies of what it was given.
function isSameData(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false
  if (Array.isArray(a) !== Array.isArray(b)) return false
  const plain = (object: object) => {
    const prototype = Object.getPrototypeOf(object)
    return Array.isArray(object) || prototype === Object.prototype || prototype === null
  }
  if (!plain(a) || !plain(b)) return false
  const keys = Object.keys(a)
  return (
    keys.length === Object.keys(b).length &&
    keys.every(
      (key) =>
        Object.hasOwn(b, key) &&
        isSameData((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key]),
    )
  )
}

export function isSameTokenFieldSegment(a: TokenFieldSegment, b: TokenFieldSegment) {
  if (a === b) return true
  if (a.type !== b.type || a.text !== b.text) return false
  return (
    a.type === 'text' || (b.type === 'token' && a.kind === b.kind && isSameData(a.value, b.value))
  )
}

export function isSameTokenFieldValue(a: TokenFieldValue, b: TokenFieldValue) {
  return (
    a === b ||
    (a.length === b.length &&
      a.every((segment, index) => isSameTokenFieldSegment(segment, b[index])))
  )
}

const unitsOf = (value: TokenFieldValue) =>
  value.flatMap((segment): (string | TokenFieldToken)[] =>
    segment.type === 'token' ? [segment] : segment.text.split(''),
  )

const isSameUnit = (a: string | TokenFieldToken, b: string | TokenFieldToken) =>
  typeof a === 'string' || typeof b === 'string' ? a === b : isSameTokenFieldSegment(a, b)

/**
 * Where the caret goes when the app replaces the value: where it was while the content before it is
 * the same, else as far from the end when the content after it is.
 */
export function mapTokenFieldSelection(
  previous: TokenFieldValue,
  next: TokenFieldValue,
  selection: TokenFieldSelection,
): TokenFieldSelection {
  const a = unitsOf(previous)
  const b = unitsOf(next)
  const shorter = Math.min(a.length, b.length)
  let before = 0
  while (before < shorter && isSameUnit(a[before], b[before])) before += 1
  let after = 0
  while (after < shorter - before && isSameUnit(a.at(-1 - after)!, b.at(-1 - after)!)) after += 1
  const map = (position: number) => {
    if (position <= before) return position
    if (a.length - position <= after) return b.length - (a.length - position)
    return Math.min(position, b.length - after)
  }
  return { anchor: map(selection.anchor), focus: map(selection.focus) }
}

export type TokenFieldDeletionUnit = 'character' | 'word' | 'line'

type SegmenterLike = { segment(text: string): Iterable<{ segment: string; isWordLike?: boolean }> }

const segmenterOf = (granularity: 'grapheme' | 'word', locale: Intl.LocalesArgument) =>
  new Intl.Segmenter(locale as string | undefined, { granularity }) as unknown as SegmenterLike

function getWordLength(line: string, backward: boolean, locale: Intl.LocalesArgument) {
  const words = Array.from(segmenterOf('word', locale).segment(line))
  if (backward) words.reverse()
  let length = 0
  let kind: boolean | undefined
  for (const { segment, isWordLike = false } of words) {
    const space = /^\s+$/u.test(segment)
    if (kind === undefined) {
      if (!space) kind = isWordLike
    } else if (kind || isWordLike || space) {
      break
    }
    length += segment.length
  }
  return length
}

/**
 * What Backspace (`backward`) or Delete removes at a caret: a token next to it whole, a line break
 * alone, else a grapheme, a word with the space between it and the caret, or the rest of the line.
 */
export function getTokenFieldDeletion(params: {
  value: TokenFieldValue
  position: number
  unit: TokenFieldDeletionUnit
  backward: boolean
  locale?: Intl.LocalesArgument
}): { start: number; end: number } {
  const { value, position, unit, backward } = params
  const range = (length: number) =>
    backward
      ? { start: position - length, end: position }
      : { start: position, end: position + length }
  const total = getTokenFieldLength(value)
  if (backward ? position <= 0 : position >= total) return range(0)
  if (unit === 'line') {
    const units = unitsOf(value)
    let length = 0
    const next = () => (backward ? units[position - length - 1] : units[position + length])
    while (next() !== undefined && next() !== '\n') length += 1
    return range(length || 1)
  }
  if (getTokenAt(value, backward ? position - 1 : position)) return range(1)
  const run = getTokenFieldRun(value, position)
  const text = backward
    ? run.text.slice(0, position - run.start)
    : run.text.slice(position - run.start)
  if (backward ? text.endsWith('\n') : text.startsWith('\n')) return range(1)
  const line = backward ? text.slice(text.lastIndexOf('\n') + 1) : text.split('\n', 1)[0]
  if (unit === 'word') return range(getWordLength(line, backward, params.locale))
  const graphemes = Array.from(segmenterOf('grapheme', params.locale).segment(line))
  return range((backward ? graphemes.at(-1)! : graphemes[0]).segment.length)
}

/** The deletion an `inputType` asks for, or `null` for one that names its range another way. */
export function getTokenFieldDeletionType(
  inputType: string,
): { unit: TokenFieldDeletionUnit; backward: boolean; soft: boolean } | null {
  const match = /^delete(Content|Word|SoftLine|HardLine)(Backward|Forward)$/.exec(inputType)
  if (!match) return null
  const unit = match[1] === 'Content' ? 'character' : match[1] === 'Word' ? 'word' : 'line'
  return { unit, backward: match[2] === 'Backward', soft: match[1] === 'SoftLine' }
}

export interface TokenFieldSnapshot {
  value: TokenFieldValue
  selection: TokenFieldSelection
}

export type TokenFieldEditKind = 'insert' | 'delete' | 'compose' | 'step'

export interface TokenFieldHistory {
  past: readonly TokenFieldSnapshot[]
  present: TokenFieldSnapshot
  future: readonly TokenFieldSnapshot[]
  /** The edit the next one of its kind joins. */
  open: { kind: TokenFieldEditKind; time: number } | null
}

/** Typing after a longer pause is a step of its own, in milliseconds. */
export const TOKEN_FIELD_HISTORY_PAUSE = 1000
export const TOKEN_FIELD_HISTORY_LIMIT = 200

export function createTokenFieldHistory(present: TokenFieldSnapshot): TokenFieldHistory {
  return { past: [], present, future: [], open: null }
}

/** Adds an edit: typing joins the typing before it, any other kind is one step. */
export function recordTokenFieldHistory(
  history: TokenFieldHistory,
  edit: {
    kind: TokenFieldEditKind
    before: TokenFieldSelection
    after: TokenFieldSnapshot
    time: number
  },
): TokenFieldHistory {
  const { open } = history
  const joins =
    open !== null &&
    edit.kind !== 'step' &&
    open.kind === edit.kind &&
    (edit.kind === 'compose' || edit.time - open.time <= TOKEN_FIELD_HISTORY_PAUSE)
  const past = joins
    ? history.past
    : [...history.past, { value: history.present.value, selection: edit.before }]
  return {
    past: past.slice(-TOKEN_FIELD_HISTORY_LIMIT),
    present: edit.after,
    future: [],
    open: edit.kind === 'step' ? null : { kind: edit.kind, time: edit.time },
  }
}

/** Ends the step typing is in: the caret moved, or a composition ended. */
export function closeTokenFieldHistory(history: TokenFieldHistory): TokenFieldHistory {
  return history.open === null ? history : { ...history, open: null }
}

export function moveTokenFieldHistory(
  history: TokenFieldHistory,
  direction: 'undo' | 'redo',
): TokenFieldHistory | null {
  const { past, present, future } = history
  if (direction === 'undo') {
    const previous = past.at(-1)
    return previous
      ? { past: past.slice(0, -1), present: previous, future: [present, ...future], open: null }
      : null
  }
  const [next, ...rest] = future
  return next ? { past: [...past, present], present: next, future: rest, open: null } : null
}

/** What a history shortcut asks for: Mod+Z, Shift+Mod+Z, and Control+Y away from Apple's keyboards. */
export function getTokenFieldHistoryAction(
  event: { key: string; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean; altKey: boolean },
  apple: boolean,
): 'undo' | 'redo' | null {
  const modifier = apple ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey
  if (!modifier || event.altKey) return null
  const key = event.key.toLowerCase()
  if (key === 'z') return event.shiftKey ? 'redo' : 'undo'
  return key === 'y' && !apple && !event.shiftKey ? 'redo' : null
}

/** The clipboard type that holds the segments beside `text/plain`. */
export const TOKEN_FIELD_CLIPBOARD_TYPE = 'application/x-hamur-token-field'

/** The clipboard data of a selection; without `segments` when a token's value is no JSON. */
export function serializeTokenField(value: TokenFieldValue): {
  text: string
  segments: string | null
} {
  let segments: string | null = null
  try {
    segments = JSON.stringify(value)
  } catch {
    segments = null
  }
  return { text: getTokenFieldText(value), segments }
}

/** The segments of clipboard data, rebuilt from their known fields, or `null` when it is not some. */
export function parseTokenField(data: string): TokenFieldValue | null {
  let parsed: unknown
  try {
    parsed = JSON.parse(data)
  } catch {
    return null
  }
  if (!Array.isArray(parsed)) return null
  const segments: TokenFieldSegment[] = []
  for (const entry of parsed as Array<Record<string, unknown> | null>) {
    if (typeof entry !== 'object' || entry === null || typeof entry.text !== 'string') return null
    if (entry.type === 'text') {
      segments.push(textOf(entry.text))
    } else if (
      entry.type === 'token' &&
      entry.text !== '' &&
      (entry.kind === undefined || typeof entry.kind === 'string')
    ) {
      const token: TokenFieldToken = { type: 'token', text: entry.text }
      if (entry.kind !== undefined) token.kind = entry.kind
      if (entry.value !== undefined) token.value = entry.value
      segments.push(token)
    } else {
      return null
    }
  }
  return normalizeTokenFieldValue(segments)
}

/** `tokenize` on a text: its segments when it found a token, else `null`. */
export function tokenizeTokenFieldText(
  text: string,
  tokenize: ((text: string) => TokenFieldValue | null | undefined) | undefined,
): TokenFieldValue | null {
  const segments = text === '' ? null : tokenize?.(text)
  return segments?.some(isTokenFieldToken) ? normalizeTokenFieldValue(segments) : null
}

/**
 * The query the caret is in, by Mention Input's rules on the run of text around it, at positions of
 * the value. Without triggers (`null`) the run is the query, trimmed.
 */
export function getTokenFieldQuery(params: {
  value: TokenFieldValue
  selection: TokenFieldSelection | null
  triggers: readonly MentionInputNormalizedTrigger[] | null
}): TokenFieldQuery | null {
  const { value, selection, triggers } = params
  if (!selection || selection.anchor !== selection.focus) return null
  const run = getTokenFieldRun(value, selection.focus)
  if (triggers === null) {
    const start = run.end - run.text.trimStart().length
    return { trigger: '', text: run.text.trim(), start, end: run.end }
  }
  const caret = selection.focus - run.start
  const query = getMentionInputQuery({
    value: run.text,
    selectionStart: caret,
    selectionEnd: caret,
    triggers,
  })
  if (!query) return null
  const startOfLine = triggers.find((trigger) => trigger.char === query.trigger)?.startOfLine
  if (startOfLine && query.start === 0 && run.start > 0) return null
  return { ...query, start: query.start + run.start, end: query.end + run.start }
}

/** What an item inserts and its suffix, which is left out when whitespace already follows. */
export function getTokenFieldInsertion(params: {
  value: TokenFieldValue
  end: number
  item: TokenFieldTokenInit | string
  suffix: string
}): TokenFieldValue {
  const { value, end, item, suffix } = params
  const after = sliceTokenField(value, end, end + 1)[0]
  const spaced = after?.type === 'text' && /^\s/u.test(after.text)
  return normalizeTokenFieldValue([
    typeof item === 'string' ? textOf(item) : createTokenFieldToken(item),
    textOf(spaced ? '' : suffix),
  ])
}

/** The text `insertTrigger` writes at a position: the trigger, after a space when it needs one. */
export function getTokenFieldTriggerText(params: {
  value: TokenFieldValue
  position: number
  trigger: string
  triggers: readonly MentionInputNormalizedTrigger[]
}) {
  const run = getTokenFieldRun(params.value, params.position)
  const previous = Array.from(run.text.slice(0, params.position - run.start)).at(-1)
  return isMentionInputBoundary(previous, params.triggers) ? params.trigger : ` ${params.trigger}`
}

/**
 * The token to say after the selection moved: the one selected, the one the caret stepped over, else
 * the one it stopped beside, after it first.
 */
export function getTokenFieldMovedToken(
  value: TokenFieldValue,
  previous: TokenFieldSelection | null,
  next: TokenFieldSelection,
): TokenFieldToken | null {
  const start = Math.min(next.anchor, next.focus)
  const end = Math.max(next.anchor, next.focus)
  if (start !== end) return end - start === 1 ? getTokenAt(value, start) : null
  if (previous && Math.abs(previous.focus - start) === 1) {
    const crossed = getTokenAt(value, Math.min(previous.focus, start))
    if (crossed) return crossed
  }
  return getTokenAt(value, start) ?? (start > 0 ? getTokenAt(value, start - 1) : null)
}

/** What a form gets: `getFormValue`'s string or the plain text, and nothing for an empty field. */
export function getTokenFieldFormValue(
  value: TokenFieldValue,
  getFormValue: ((value: TokenFieldValue) => string) | undefined,
) {
  if (value.length === 0) return ''
  return getFormValue ? getFormValue(value) : getTokenFieldText(value)
}

/** The ARIA of the Input: a `textbox`, or a `combobox` on one line with suggestions. */
export function getTokenFieldInputAria(params: {
  multiline: boolean
  suggestions: boolean
  open: boolean
  listId: string | undefined
  placeholder: string | undefined
}): Props {
  const { multiline, suggestions, open, listId } = params
  const aria: Props = suggestions ? getMentionInputInputAria({ multiline, open, listId }) : {}
  const role = aria.role ?? 'textbox'
  return {
    ...aria,
    role,
    'aria-multiline': multiline ? 'true' : undefined,
    'aria-placeholder': role === 'textbox' ? params.placeholder : undefined,
  }
}

const NONE = () => null

export const tokenFieldStateAttributesMapping: StateAttributesMapping<
  TokenFieldRootState & { popupSide: string | null; listEmpty: boolean }
> = {
  value: NONE,
  query: NONE,
  composing: NONE,
  open: (open) => (open ? { 'data-popup-open': '' } : null),
  trigger: (trigger) => (trigger ? { 'data-trigger': trigger } : null),
  popupSide: (side) => (side ? { 'data-popup-side': side } : null),
  listEmpty: (empty) => (empty ? { 'data-list-empty': '' } : null),
}
