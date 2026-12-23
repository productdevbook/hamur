import { REASONS, createChangeEventDetails } from './events'
import type { ChangeEventDetails } from './events'

export const INLINE_COMPLETION_DEFAULTS = {
  delay: 300,
  minLength: 1,
  announceDelay: 1000,
}

export const INLINE_COMPLETION_CARET_X = '--inline-completion-caret-x'
export const INLINE_COMPLETION_CARET_Y = '--inline-completion-caret-y'
export const INLINE_COMPLETION_CARET_HEIGHT = '--inline-completion-caret-height'

export type InlineCompletionUnit = 'all' | 'word'

export interface InlineCompletionRequest {
  value: string
}

export interface InlineCompletionActionDetails {
  readonly signal: AbortSignal
}

export type InlineCompletionSuggestionAction = (
  request: InlineCompletionRequest,
  details: InlineCompletionActionDetails,
) => string | null | undefined | PromiseLike<string | null | undefined>

export type InlineCompletionAcceptReason =
  | typeof REASONS.keyboard
  | typeof REASONS.acceptPress
  | typeof REASONS.imperativeAction

export type InlineCompletionDismissReason =
  | typeof REASONS.escapeKey
  | typeof REASONS.imperativeAction

export type InlineCompletionAcceptEventDetails =
  ChangeEventDetails<InlineCompletionAcceptReason> & {
    readonly unit: InlineCompletionUnit
  }

export type InlineCompletionDismissEventDetails = ChangeEventDetails<InlineCompletionDismissReason>

export function createInlineCompletionAcceptDetails(
  reason: InlineCompletionAcceptReason,
  unit: InlineCompletionUnit,
  event?: Event | undefined,
  trigger?: Element | undefined,
) {
  return createChangeEventDetails(reason, event, trigger, {
    unit,
  }) as InlineCompletionAcceptEventDetails
}

export interface InlineCompletionLabels {
  accept: string
  keyHint: string
  suggestion: string | ((suggestion: string, first: boolean) => string)
  accepted: string
}

export const DEFAULT_INLINE_COMPLETION_LABELS: InlineCompletionLabels = {
  accept: 'Accept suggestion',
  keyHint: 'Suggestions may appear. Tab accepts.',
  suggestion: (suggestion, first) =>
    first
      ? `Suggestion: ${suggestion}. Press Tab to accept, Escape to dismiss.`
      : `Suggestion: ${suggestion}`,
  accepted: 'Accepted',
}

export function getInlineCompletionLabels(
  labels: Partial<InlineCompletionLabels> | undefined,
): InlineCompletionLabels {
  return {
    accept: labels?.accept ?? DEFAULT_INLINE_COMPLETION_LABELS.accept,
    keyHint: labels?.keyHint ?? DEFAULT_INLINE_COMPLETION_LABELS.keyHint,
    suggestion: labels?.suggestion ?? DEFAULT_INLINE_COMPLETION_LABELS.suggestion,
    accepted: labels?.accepted ?? DEFAULT_INLINE_COMPLETION_LABELS.accepted,
  }
}

export function getInlineCompletionAnnouncement(
  labels: Partial<InlineCompletionLabels> | undefined,
  suggestion: string,
  first: boolean,
) {
  const text = suggestion.trim()
  if (text === '') return ''
  const { suggestion: label } = getInlineCompletionLabels(labels)
  return typeof label === 'function'
    ? label(text, first)
    : label.replace('{suggestion}', () => text)
}

export interface InlineCompletionFieldFacts {
  disabled: boolean
  readOnly: boolean
  composing: boolean
  focused: boolean
  popupOpen: boolean
  password: boolean
  selectionStart: number
  selectionEnd: number
  length: number
  maxLength: number
}

export function canShowInlineCompletion(facts: InlineCompletionFieldFacts) {
  return (
    !facts.disabled &&
    !facts.readOnly &&
    !facts.composing &&
    facts.focused &&
    !facts.popupOpen &&
    !facts.password &&
    facts.selectionStart === facts.length &&
    facts.selectionEnd === facts.length &&
    (facts.maxLength < 0 || facts.length < facts.maxLength)
  )
}

export function canRequestInlineCompletion(facts: InlineCompletionFieldFacts, minLength: number) {
  return canShowInlineCompletion(facts) && facts.length >= minLength
}

export function isInlineCompletionTyping(event: {
  inputType?: string | undefined
  isTrusted: boolean
}) {
  const type = event.inputType ?? ''
  if (type.startsWith('delete') || type.startsWith('history')) return false
  return event.isTrusted || /^insert(?:Text|CompositionText|LineBreak|Paragraph)$/.test(type)
}

// What only continues the character before it: a mark, a joiner, a skin tone, half a pair.
const CONTINUES = /^[\p{M}\p{Emoji_Modifier}\u200d\udc00-\udfff]/u

let graphemes: Intl.Segmenter | undefined

function getCharacterStart(text: string, index: number) {
  if (index >= text.length) return text.length
  if (typeof Intl.Segmenter === 'function') {
    graphemes ??= new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    return graphemes.segment(text).containing(index)!.index
  }
  let start = index
  while (start > 0 && (CONTINUES.test(text.slice(start)) || text[start - 1] === '\u200d')) {
    start -= 1
  }
  return start
}

export function fitInlineCompletion(
  suggestion: unknown,
  field: { length: number; maxLength: number; multiline: boolean },
): string {
  if (typeof suggestion !== 'string') return ''
  let text = suggestion.replace(/\r\n?/g, '\n')
  if (!field.multiline) text = text.split('\n', 1)[0]!
  if (field.maxLength >= 0) {
    text = text.slice(0, getCharacterStart(text, Math.max(0, field.maxLength - field.length)))
  }
  return text.trim() === '' ? '' : text
}

export function getInlineCompletionRest(previous: string, value: string, suggestion: string) {
  if (value.length <= previous.length || !value.startsWith(previous)) return null
  const typed = value.slice(previous.length)
  if (!suggestion.startsWith(typed)) return null
  if (getCharacterStart(suggestion, typed.length) !== typed.length) return null
  return suggestion.slice(typed.length)
}

let segmenter: Intl.Segmenter | undefined

export function getInlineCompletionWord(suggestion: string) {
  if (typeof Intl.Segmenter !== 'function') {
    return /^\s*\S+/.exec(suggestion)?.[0] ?? suggestion
  }
  segmenter ??= new Intl.Segmenter(undefined, { granularity: 'word' })
  for (const { index, segment, isWordLike } of segmenter.segment(suggestion)) {
    if (isWordLike) return suggestion.slice(0, index + segment.length)
  }
  return suggestion
}

export type InlineCompletionKeyAction = 'accept' | 'accept-word' | 'dismiss' | null

export interface InlineCompletionKeyInput {
  key: string
  shiftKey: boolean
  ctrlKey: boolean
  metaKey: boolean
  altKey: boolean
  composing: boolean
  prevented: boolean
  shown: boolean
  rtl: boolean
  apple: boolean
}

export function getInlineCompletionKeyAction(
  input: InlineCompletionKeyInput,
): InlineCompletionKeyAction {
  if (!input.shown || input.prevented || input.composing || input.shiftKey || input.altKey) {
    return null
  }
  const plain = !input.ctrlKey && !input.metaKey
  if (input.key === (input.rtl ? 'ArrowLeft' : 'ArrowRight')) {
    if (plain) return 'accept'
    const word = input.apple ? input.metaKey && !input.ctrlKey : input.ctrlKey && !input.metaKey
    return word ? 'accept-word' : null
  }
  if (!plain) return null
  if (input.key === 'Tab') return 'accept'
  return input.key === 'Escape' ? 'dismiss' : null
}
