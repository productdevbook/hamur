import { REASONS } from './events'
import type { ChangeEventDetails } from './events'
import type { Props, StateAttributesMapping } from './props'

export interface MentionInputTrigger {
  char: string
  allowSpaces?: boolean | undefined
  startOfLine?: boolean | undefined
}

export interface MentionInputNormalizedTrigger {
  char: string
  allowSpaces: boolean
  startOfLine: boolean
}

export type MentionInputTriggerProp = string | readonly (string | MentionInputTrigger)[]

export interface MentionInputQuery {
  trigger: string
  text: string
  start: number
  end: number
}

export type MentionInputChangeReason =
  | typeof REASONS.inputChange
  | typeof REASONS.itemPress
  | typeof REASONS.imperativeAction
  | typeof REASONS.escapeKey
  | typeof REASONS.focusOut
  | typeof REASONS.outsidePress
  | typeof REASONS.none

export type MentionInputChangeEventDetails = ChangeEventDetails<MentionInputChangeReason>

export interface MentionInputInsertEventDetails extends Omit<
  ChangeEventDetails<typeof REASONS.itemPress>,
  'trigger'
> {
  trigger: string
  start: number
  end: number
  text: string
}

export interface MentionInputActions {
  close(): void
  unmount(): void
  insertTrigger(trigger?: string): void
}

export interface MentionInputLabels {
  suggestions: (count: number) => string
  noSuggestions: string
  inserted: (text: string) => string
}

export interface MentionInputRootState {
  value: string
  query: MentionInputQuery | null
  trigger: string | null
  open: boolean
  disabled: boolean
  readOnly: boolean
  required: boolean
}

export const DEFAULT_MENTION_INPUT_LABELS: MentionInputLabels = {
  suggestions: (count) => (count === 1 ? '1 suggestion' : `${count} suggestions`),
  noSuggestions: 'No suggestions',
  inserted: (text) => `${text} inserted`,
}

export function getMentionInputLabels(
  labels: Partial<MentionInputLabels> | undefined,
): MentionInputLabels {
  const merged = { ...DEFAULT_MENTION_INPUT_LABELS }
  if (labels) {
    for (const key of Object.keys(labels) as Array<keyof MentionInputLabels>) {
      const value = labels[key]
      if (value !== undefined) {
        ;(merged as any)[key] = value
      }
    }
  }
  return merged
}

export function getMentionInputStatusText(count: number, labels: MentionInputLabels) {
  return count === 0 ? labels.noSuggestions : labels.suggestions(count)
}

/**
 * The triggers as one list of single code points. A `char` that is not one code point is left
 * out and returned in `invalid`.
 */
export function normalizeMentionInputTriggers(trigger: MentionInputTriggerProp | undefined): {
  triggers: MentionInputNormalizedTrigger[]
  invalid: string[]
} {
  const list = typeof trigger === 'string' || trigger == null ? [trigger ?? '@'] : trigger
  const triggers: MentionInputNormalizedTrigger[] = []
  const invalid: string[] = []
  for (const entry of list) {
    const value = typeof entry === 'string' ? { char: entry } : entry
    if (Array.from(value.char).length !== 1) {
      invalid.push(value.char)
      continue
    }
    triggers.push({
      char: value.char,
      allowSpaces: Boolean(value.allowSpaces),
      startOfLine: Boolean(value.startOfLine),
    })
  }
  return { triggers, invalid }
}

export function getMentionInputTriggerError(char: string, component = 'MentionInput') {
  return (
    `Base UI: ${component}.Root got the trigger "${char}", which is not one character. ` +
    'A trigger is one Unicode code point, so this one is ignored. ' +
    'Pass one character per trigger.'
  )
}

const NO_SPACE_SCRIPT =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u
const OPENING = /[\s\p{Ps}\p{Pi}"']/u

/** Whether a trigger after `char` (`undefined` at the start of the value) starts a query. */
export function isMentionInputBoundary(
  char: string | undefined,
  triggers: readonly MentionInputNormalizedTrigger[],
) {
  if (char === undefined) {
    return true
  }
  return (
    OPENING.test(char) ||
    triggers.some((trigger) => trigger.char === char) ||
    NO_SPACE_SCRIPT.test(char)
  )
}

/** The query the caret is in, from the trigger to the caret, or `null`. Indices are UTF-16. */
export function getMentionInputQuery(params: {
  value: string
  selectionStart: number | null
  selectionEnd: number | null
  triggers: readonly MentionInputNormalizedTrigger[]
}): MentionInputQuery | null {
  const { value, selectionStart, selectionEnd, triggers } = params
  if (selectionStart == null || selectionStart !== selectionEnd) {
    return null
  }
  const before = Array.from(value.slice(0, selectionStart))
  for (let index = before.length - 1; index >= 0; index -= 1) {
    const char = before[index]
    if (char === '\n' || char === '\r') {
      return null
    }
    const trigger = triggers.find((candidate) => candidate.char === char)
    if (!trigger) {
      continue
    }
    const previous = before[index - 1]
    const atLineStart = previous === undefined || previous === '\n' || previous === '\r'
    if (trigger.startOfLine ? !atLineStart : !isMentionInputBoundary(previous, triggers)) {
      continue
    }
    const text = before.slice(index + 1).join('')
    if (trigger.allowSpaces ? /[^\S ]| {2}/u.test(text) : /\s/u.test(text)) {
      return null
    }
    return {
      trigger: char,
      text,
      start: before.slice(0, index).join('').length,
      end: selectionStart,
    }
  }
  return null
}

export function isSameMentionInputQuery(a: MentionInputQuery | null, b: MentionInputQuery | null) {
  if (a === null || b === null) {
    return a === b
  }
  return a.trigger === b.trigger && a.text === b.text && a.start === b.start && a.end === b.end
}

/**
 * Whether an `input` event opens the popup: typed text (`insertText`, `insertCompositionText`)
 * or an event without `inputType`. A paste, drop, replacement, undo, redo or deletion does not.
 */
export function shouldOpenMentionInput(inputType: string | null | undefined) {
  return (
    inputType == null ||
    inputType === '' ||
    inputType === 'insertText' ||
    inputType === 'insertCompositionText'
  )
}

/** Whether a spaced query ends: it holds a space and the filtered list is empty. */
export function shouldEndSpacedQuery(query: MentionInputQuery | null, filteredCount: number) {
  return query !== null && /\s/u.test(query.text) && filteredCount === 0
}

/**
 * The replacement of an item's insertion: `query.start` to `query.end` becomes `text` and the
 * suffix, left out when whitespace already follows the caret. `fits` is false when the result
 * would be longer than `maxLength` (below 0: no limit).
 */
export function getMentionInputInsertion(params: {
  value: string
  query: MentionInputQuery
  text: string
  suffix: string
  maxLength: number
}): { start: number; end: number; text: string; inserted: string; caret: number; fits: boolean } {
  const { value, query, text, suffix, maxLength } = params
  const after = value.slice(query.end, query.end + 1)
  const full = after !== '' && /\s/u.test(after) ? text : text + suffix
  return {
    start: query.start,
    end: query.end,
    text: full,
    inserted: text,
    caret: query.start + full.length,
    fits: maxLength < 0 || value.length - (query.end - query.start) + full.length <= maxLength,
  }
}

/** The text `insertTrigger` writes at the caret: the trigger, after a space when needed. */
export function getMentionInputTriggerText(params: {
  value: string
  caret: number
  trigger: string
  triggers: readonly MentionInputNormalizedTrigger[]
}) {
  const previous = Array.from(params.value.slice(0, params.caret)).at(-1)
  return isMentionInputBoundary(previous, params.triggers) ? params.trigger : ` ${params.trigger}`
}

/**
 * The ARIA of the Input. A `textarea` keeps its `textbox` role; a single-line `input` is the
 * APG editable combobox with list autocomplete.
 */
export function getMentionInputInputAria(params: {
  multiline: boolean
  open: boolean
  listId: string | undefined
}): Props {
  const { multiline, open, listId } = params
  if (multiline) {
    return {
      role: undefined,
      'aria-expanded': undefined,
      'aria-autocomplete': 'list',
      'aria-haspopup': 'listbox',
      'aria-controls': open ? listId : undefined,
    }
  }
  return {
    role: 'combobox',
    'aria-expanded': open ? 'true' : 'false',
    'aria-autocomplete': 'list',
    'aria-haspopup': undefined,
    'aria-controls': open ? listId : undefined,
  }
}

/** What a key does in the Input. */
export type MentionInputKeyAction = 'navigate' | 'insert' | 'dismiss' | 'none'

export function getMentionInputKeyAction(params: {
  key: string
  ctrlKey: boolean
  metaKey: boolean
  altKey: boolean
  shiftKey: boolean
  composing: boolean
  defaultPrevented: boolean
  open: boolean
  highlighted: boolean
  grid: boolean
}): MentionInputKeyAction {
  const { key } = params
  if (
    !params.open ||
    params.defaultPrevented ||
    params.composing ||
    params.ctrlKey ||
    params.metaKey ||
    params.altKey ||
    params.shiftKey
  ) {
    return 'none'
  }
  if (key === 'ArrowDown' || key === 'ArrowUp') {
    return 'navigate'
  }
  if (params.grid && params.highlighted && (key === 'ArrowLeft' || key === 'ArrowRight')) {
    return 'navigate'
  }
  if (key === 'Enter') {
    return params.highlighted ? 'insert' : 'none'
  }
  if (key === 'Escape') {
    return 'dismiss'
  }
  return 'none'
}

const NONE = () => null

export const mentionInputStateAttributesMapping: StateAttributesMapping<
  MentionInputRootState & { popupSide: string | null; listEmpty: boolean }
> = {
  value: NONE,
  query: NONE,
  open: (open) => (open ? { 'data-popup-open': '' } : null),
  trigger: (trigger) => (trigger ? { 'data-trigger': trigger } : null),
  popupSide: (side) => (side ? { 'data-popup-side': side } : null),
  listEmpty: (empty) => (empty ? { 'data-list-empty': '' } : null),
}
