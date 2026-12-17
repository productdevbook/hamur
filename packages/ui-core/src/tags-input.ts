import { DEFAULT_GRID_LIST_LABELS } from './grid-list'
import type { GridListLabels } from './grid-list'
import { createChangeEventDetails } from './events'
import type { ChangeEventDetails } from './events'
import { DEFAULT_TAG_LIST_LABELS, formatTagListLabel, mergeTagListLabels } from './tag-list'
import type { TagListLabels } from './tag-list'

/** Tags Input's model: splitting text into tags, the rules, the texts and the state. */

export type TagsInputError = 'invalid' | 'duplicate' | 'too-many-tags'

export interface TagsInputRejection {
  text: string
  errors: TagsInputError[]
  /** The string `validateTag` returned. */
  message: string | undefined
}

/** `true` accepts; `false` refuses with `labels.rejectedInvalid`; a string refuses with it. */
export type TagsInputValidate = (text: string, value: readonly string[]) => boolean | string

export type TagsInputChangeReason =
  | 'keyboard'
  | 'input-change'
  | 'input-paste'
  | 'input-blur'
  | 'drop'
  | 'chip-remove-press'
  | 'clear-press'
  | 'imperative-action'
  | 'none'

export type TagsInputInputValueChangeReason =
  | 'input-change'
  | 'input-paste'
  | 'input-clear'
  | 'none'

export type TagsInputChangeDetails = ChangeEventDetails<TagsInputChangeReason> & {
  /** The tags that joined the value. */
  added: string[]
  /** The tags the value no longer holds. */
  removed: string[]
}

/** The event details of a value change, with the tags added and removed (File Upload's shape). */
export function createTagsInputChangeDetails(
  reason: TagsInputChangeReason,
  event?: Event,
  tags: { added?: string[]; removed?: string[] } = {},
): TagsInputChangeDetails {
  return createChangeEventDetails(reason, event, undefined, {
    added: tags.added ?? [],
    removed: tags.removed ?? [],
  }) as TagsInputChangeDetails
}

// ---------------------------------------------------------------------------------------------
// Splitting
// ---------------------------------------------------------------------------------------------

const LINE_BREAK = /\r\n|\r|\n/

/** Whether pasted or dropped text is a list: it holds a delimiter or a line break. */
export function isTagList(text: string, delimiters: readonly string[]) {
  return LINE_BREAK.test(text) || delimiters.some((entry) => entry !== '' && text.includes(entry))
}

/**
 * Splits text at the delimiters (the longest first where two match). Typed text keeps its last
 * segment as `rest`, still being typed; a `list` (Enter, a paste, a drop, a blur, `add`) also
 * splits at line breaks and every segment is complete.
 */
export function splitTagText(
  text: string,
  delimiters: readonly string[],
  options: { list: boolean },
): { segments: string[]; rest: string } {
  const sorted = delimiters.filter((entry) => entry !== '').sort((a, b) => b.length - a.length)
  const parts: string[] = []
  const lines = options.list ? text.split(LINE_BREAK) : [text]
  for (let line = 0; line < lines.length; line += 1) {
    const source = lines[line]
    let start = 0
    let index = 0
    while (index < source.length) {
      const match = sorted.find((entry) => source.startsWith(entry, index))
      if (match) {
        parts.push(source.slice(start, index))
        index += match.length
        start = index
      } else {
        index += 1
      }
    }
    parts.push(source.slice(start))
  }
  if (options.list) {
    return { segments: parts, rest: '' }
  }
  const rest = parts.pop() ?? ''
  return { segments: parts, rest }
}

// ---------------------------------------------------------------------------------------------
// Rules
// ---------------------------------------------------------------------------------------------

export interface TagPipelineResult {
  /** The value after the accepted segments. */
  value: string[]
  added: string[]
  /** The tags an edit replaced. */
  removed: string[]
  rejections: TagsInputRejection[]
}

/**
 * Runs segments through the rules: trimmed, empty ones dropped, `validateTag`, duplicates
 * (against the value and the earlier segments, unless `allowDuplicates`) and `max`. With
 * `replace`, the one segment takes the place of the tag at that position (an edit): that tag is
 * not a duplicate of itself and the count does not grow.
 */
export function runTagPipeline(options: {
  segments: readonly string[]
  value: readonly string[]
  validateTag?: TagsInputValidate | undefined
  allowDuplicates: boolean
  max: number
  replace?: number | undefined
}): TagPipelineResult {
  const { allowDuplicates, max, replace } = options
  const value = options.value.slice()
  const added: string[] = []
  const removed: string[] = []
  const rejections: TagsInputRejection[] = []
  const seen: string[] = []
  for (const segment of options.segments) {
    const text = segment.trim()
    if (text === '') {
      continue
    }
    const errors: TagsInputError[] = []
    let message: string | undefined
    const result = options.validateTag ? options.validateTag(text, options.value) : true
    if (result === false) {
      errors.push('invalid')
    } else if (typeof result === 'string') {
      errors.push('invalid')
      message = result
    }
    if (!allowDuplicates) {
      const others = replace == null ? value : value.filter((_, index) => index !== replace)
      if (others.includes(text) || seen.includes(text)) {
        errors.push('duplicate')
      }
    }
    if (replace == null && value.length >= max) {
      errors.push('too-many-tags')
    }
    seen.push(text)
    if (errors.length > 0) {
      rejections.push({ text, errors, message })
      continue
    }
    if (replace != null) {
      removed.push(value[replace])
      value[replace] = text
    } else {
      value.push(text)
    }
    added.push(text)
  }
  return { value, added, removed, rejections }
}

/**
 * The Input's text after a gesture: the refused texts joined by the first delimiter and a space,
 * then the segment still being typed.
 */
export function getTagsInputRest(options: {
  rejections: readonly TagsInputRejection[]
  rest: string
  delimiters: readonly string[]
}) {
  const joiner = `${options.delimiters[0] ?? ''} `
  const parts = options.rejections.map((entry) => entry.text)
  if (options.rest !== '') {
    parts.push(options.rest)
  }
  return parts.join(joiner)
}

/** Removes the tags at `indices`. */
export function removeTagsAt(value: readonly string[], indices: readonly number[]) {
  return value.filter((_, index) => !indices.includes(index))
}

/** Moves the tags at `indices` before or after the tag at `target`. */
export function moveTags(
  value: readonly string[],
  indices: readonly number[],
  target: number,
  position: 'before' | 'after',
) {
  const moved = indices
    .slice()
    .sort((a, b) => a - b)
    .map((index) => value[index])
  const rest: Array<{ text: string; index: number }> = []
  value.forEach((text, index) => {
    if (!indices.includes(index)) {
      rest.push({ text, index })
    }
  })
  let at = rest.findIndex((entry) => entry.index === target)
  if (at === -1) {
    return value.slice()
  }
  if (position === 'after') {
    at += 1
  }
  const result = rest.map((entry) => entry.text)
  result.splice(at, 0, ...moved)
  return result
}

/** Whether two values hold the same tags in the same order. */
export function areTagsEqual(a: readonly string[], b: readonly string[]) {
  return a.length === b.length && a.every((text, index) => text === b[index])
}

/** Whether the value differs from the initial one. */
export function isTagsInputDirty(value: readonly string[], initialValue: unknown) {
  if (!Array.isArray(initialValue)) {
    return value.length > 0
  }
  return !areTagsEqual(value, initialValue)
}

// ---------------------------------------------------------------------------------------------
// Texts
// ---------------------------------------------------------------------------------------------

/**
 * The texts of Tags Input. `{name}`, `{count}`, `{max}` and `{previous}` are replaced; an empty
 * text is not announced. The move texts are Grid List's.
 */
export interface TagsInputLabels
  extends
    TagListLabels,
    Pick<
      GridListLabels,
      | 'cut'
      | 'cutOne'
      | 'movedBefore'
      | 'movedBeforeOne'
      | 'movedAfter'
      | 'movedAfterOne'
      | 'moveCanceled'
    > {
  /** Announced when one tag is added. */
  added: string
  /** Announced when several tags are added in one gesture. */
  addedCount: string
  /** Announced when Clear removes the tags. */
  cleared: string
  /** Announced when an edit is saved. */
  edited: string
  /** Announced when `validateTag` returns `false`. */
  rejectedInvalid: string
  /** Announced for a duplicate. */
  rejectedDuplicate: string
  /** Announced past `max`. */
  rejectedMax: string
  /** Announced when several entries are refused in one gesture. */
  rejectedCount: string
  /** The `aria-label` of TagEditInput. */
  edit: string
  /** The Input's description. */
  count: string
  /** The Input's description with one tag. */
  countOne: string
  /** The Input's description with no tags. */
  countNone: string
}

export const DEFAULT_TAGS_INPUT_LABELS: TagsInputLabels = {
  ...DEFAULT_TAG_LIST_LABELS,
  cut: DEFAULT_GRID_LIST_LABELS.cut,
  cutOne: DEFAULT_GRID_LIST_LABELS.cutOne,
  movedBefore: DEFAULT_GRID_LIST_LABELS.movedBefore,
  movedBeforeOne: DEFAULT_GRID_LIST_LABELS.movedBeforeOne,
  movedAfter: DEFAULT_GRID_LIST_LABELS.movedAfter,
  movedAfterOne: DEFAULT_GRID_LIST_LABELS.movedAfterOne,
  moveCanceled: DEFAULT_GRID_LIST_LABELS.moveCanceled,
  added: '{name} added',
  addedCount: '{count} tags added',
  cleared: 'All tags removed',
  edited: '{previous} changed to {name}',
  rejectedInvalid: '{name} is not valid',
  rejectedDuplicate: '{name} is already added',
  rejectedMax: 'No more than {max} tags',
  rejectedCount: '{count} entries were not added',
  edit: 'Edit {name}',
  count: '{count} tags',
  countOne: '1 tag',
  countNone: 'No tags',
}

export function getTagsInputLabels(labels: Partial<TagsInputLabels> | undefined) {
  return mergeTagListLabels(DEFAULT_TAGS_INPUT_LABELS, labels)
}

function formatCount(count: number, locale: Intl.LocalesArgument | undefined) {
  return new Intl.NumberFormat(locale).format(count)
}

/** The text of one refusal: the `validateTag` message, else the text of its first error. */
export function getTagsInputRejectionText(
  rejection: TagsInputRejection,
  labels: TagsInputLabels,
  max: number,
  locale?: Intl.LocalesArgument | undefined,
) {
  if (rejection.message !== undefined) {
    return rejection.message
  }
  const key =
    rejection.errors[0] === 'duplicate'
      ? 'rejectedDuplicate'
      : rejection.errors[0] === 'too-many-tags'
        ? 'rejectedMax'
        : 'rejectedInvalid'
  return formatTagListLabel(labels[key], {
    name: rejection.text,
    max: Number.isFinite(max) ? formatCount(max, locale) : String(max),
  })
}

/**
 * The text of the status region after a gesture: what was added, removed, cleared or edited,
 * then what was refused ("2 tags added. x is already added"). Empty when there is nothing to say.
 */
export function getTagsInputAnnouncement(options: {
  added?: readonly string[] | undefined
  removed?: readonly string[] | undefined
  cleared?: boolean | undefined
  edited?: { previous: string; name: string } | undefined
  rejections?: readonly TagsInputRejection[] | undefined
  max: number
  labels: TagsInputLabels
  locale?: Intl.LocalesArgument | undefined
}) {
  const { labels, locale } = options
  const added = options.added ?? []
  const removed = options.removed ?? []
  const rejections = options.rejections ?? []
  const parts: string[] = []
  if (options.edited) {
    parts.push(
      formatTagListLabel(labels.edited, {
        previous: options.edited.previous,
        name: options.edited.name,
      }),
    )
  } else if (options.cleared) {
    parts.push(labels.cleared)
  } else {
    if (removed.length === 1) {
      parts.push(formatTagListLabel(labels.removed, { name: removed[0] }))
    } else if (removed.length > 1) {
      parts.push(
        formatTagListLabel(labels.removedCount, { count: formatCount(removed.length, locale) }),
      )
    }
    if (added.length === 1) {
      parts.push(formatTagListLabel(labels.added, { name: added[0] }))
    } else if (added.length > 1) {
      parts.push(
        formatTagListLabel(labels.addedCount, { count: formatCount(added.length, locale) }),
      )
    }
  }
  if (rejections.length === 1) {
    parts.push(getTagsInputRejectionText(rejections[0], labels, options.max, locale))
  } else if (rejections.length > 1) {
    parts.push(
      formatTagListLabel(labels.rejectedCount, { count: formatCount(rejections.length, locale) }),
    )
  }
  return parts.filter((part) => part !== '').join('. ')
}

/** The Input's description: `{count} tags`, `1 tag`, `No tags`. */
export function getTagsInputCountText(
  count: number,
  labels: TagsInputLabels,
  locale?: Intl.LocalesArgument | undefined,
) {
  if (count === 0) {
    return labels.countNone
  }
  if (count === 1) {
    return labels.countOne
  }
  return formatTagListLabel(labels.count, { count: formatCount(count, locale) })
}

// ---------------------------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------------------------

/** The state `valueChangeAction` adds (decision 210). */
export interface TagsInputActionState {
  /** Whether a `valueChangeAction` run is pending or waiting. */
  pending: boolean
  /** The reason the last `valueChangeAction` run failed, until the next change starts. */
  actionError: unknown
}

/** The state of the Root, the List and the Input, without the Field's. */
export interface TagsInputOwnState {
  disabled: boolean
  readOnly: boolean
  required: boolean
  empty: boolean
  full: boolean
}

export function getTagsInputState(options: {
  value: readonly string[]
  max: number
  disabled: boolean
  readOnly: boolean
  required: boolean
}): TagsInputOwnState {
  return {
    disabled: options.disabled,
    readOnly: options.readOnly,
    required: options.required,
    empty: options.value.length === 0,
    full: options.value.length >= options.max,
  }
}

/** The attributes of the Root, the List and the Input: the default mapping of the flags. */
export const tagsInputStateAttributes = {}

/** The Input's attributes: `data-rejected` with the first error of the last refusal. */
export const tagsInputInputStateAttributes = {
  rejected: (value: TagsInputError | null) => (value ? { 'data-rejected': value } : null),
}

/** The strings that end a tag by default. */
export const DEFAULT_TAGS_INPUT_DELIMITERS: readonly string[] = [',']
