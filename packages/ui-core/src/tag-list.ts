import { getChipKeyAction, getChipNavigationKeys } from './combobox'
import { formatPaginationLabel } from './pagination'
import type { Props } from './props'

/**
 * The tag list Tags Input and Tag Group share: the role of the list, the removal targets and
 * where focus goes after them, the keys on a tag, the guard against a second removal key, the
 * shared texts and the ARIA of a tag and its remove button.
 */

export type TagListKind = 'tags-input' | 'tag-group'

/** `grid` with tags, `group` without: a grid must hold rows (decision 21). */
export function getTagListRole(count: number): 'grid' | 'group' {
  return count > 0 ? 'grid' : 'group'
}

/** The ARIA of the tag list: Grid List's with the empty role, and `aria-readonly` on a grid. */
export function getTagListAriaProps(options: {
  id?: string | undefined
  empty: boolean
  selectable: boolean
  multiple: boolean
  disabled: boolean
  readOnly: boolean
}): Props {
  const role = options.empty ? 'group' : 'grid'
  return {
    id: options.id,
    role,
    'aria-multiselectable':
      (role === 'grid' && options.selectable && options.multiple) || undefined,
    'aria-disabled': options.disabled || undefined,
    'aria-readonly': (role === 'grid' && options.readOnly) || undefined,
  }
}

/** The ARIA of a tag: a row named by its text; `aria-selected` only on a selectable tag. */
export function getTagRowProps(options: {
  id?: string | undefined
  selectable: boolean
  selected: boolean
  disabled: boolean
  textId: string | undefined
}): Props {
  return {
    id: options.id,
    role: 'row',
    'aria-selected': options.selectable ? options.selected : undefined,
    'aria-disabled': options.disabled || undefined,
    'aria-labelledby': options.textId,
  }
}

/** The ARIA of a remove button: "Remove" and the tag's text, `aria-disabled` when it cannot. */
export function getTagRemoveAriaProps(options: {
  id: string | undefined
  textId: string | undefined
  label: string
  disabled: boolean
}): Props {
  return {
    id: options.id,
    type: 'button',
    'aria-label': options.label,
    'aria-labelledby': options.id && options.textId ? `${options.id} ${options.textId}` : undefined,
    'aria-disabled': options.disabled || undefined,
  }
}

export interface TagRemovalCandidate {
  disabled: boolean
  removable: boolean
}

/** Whether a tag can go: enabled, removable, in a list that removes. */
export function isTagRemovable(tag: TagRemovalCandidate, listCanRemove: boolean) {
  return listCanRemove && tag.removable && !tag.disabled
}

/**
 * The positions a removal key on the tag at `focused` removes: that tag, or every selected
 * removable tag when it is selected (Tag Group). Empty when the focused tag cannot go.
 */
export function getTagRemovalTargets(options: {
  focused: number
  selected: readonly number[]
  tags: readonly TagRemovalCandidate[]
}): number[] {
  const { focused, tags } = options
  const tag = tags[focused]
  if (!tag || !isTagRemovable(tag, true)) {
    return []
  }
  if (!options.selected.includes(focused)) {
    return [focused]
  }
  return options.selected
    .filter((index) => tags[index] && isTagRemovable(tags[index], true))
    .sort((a, b) => a - b)
}

/**
 * Where focus goes once the tags at `removed` are gone, as a position in the list after the
 * removal: the first tag after `index` that stays, else the last one before it, else `-1` (the
 * Input of a Tags Input, the Root of a Tag Group).
 */
export function getFocusAfterTagRemoval(options: {
  index: number
  removed: readonly number[]
  count: number
}): number {
  const { index, removed, count } = options
  const gone = new Set(removed)
  const newIndex = (old: number) => old - removed.filter((entry) => entry < old).length
  for (let current = index + 1; current < count; current += 1) {
    if (!gone.has(current)) {
      return newIndex(current)
    }
  }
  for (let current = index - 1; current >= 0; current -= 1) {
    if (!gone.has(current)) {
      return newIndex(current)
    }
  }
  return -1
}

/** What a key on a tag does before the list's navigation, `null` to leave it to the list. */
export type TagKeyAction =
  | { kind: 'remove' }
  | { kind: 'edit' }
  | { kind: 'input'; preventDefault: boolean }
  | { kind: 'none' }

/**
 * The keys a tag handles itself: removal (Delete, Backspace, not repeated), and in a Tags Input
 * Enter (edit), the next key on the last tag, Escape, Space and printable keys (to the Input).
 * Upstream's `getChipKeyAction` decides the printable keys and the next key.
 */
export function getTagKeyAction(options: {
  key: string
  rtl: boolean
  last: boolean
  editable: boolean
  kind: TagListKind
  moving: boolean
  repeat: boolean
  shiftKey: boolean
  ctrlKey: boolean
  metaKey: boolean
  altKey: boolean
}): TagKeyAction | null {
  const { key, kind } = options
  const anyModifier = options.shiftKey || options.ctrlKey || options.metaKey || options.altKey
  if ((key === 'Delete' || key === 'Backspace') && !anyModifier) {
    return options.repeat ? { kind: 'none' } : { kind: 'remove' }
  }
  if (kind !== 'tags-input') {
    return null
  }
  if (key === 'Enter' && !anyModifier) {
    return options.editable ? { kind: 'edit' } : { kind: 'none' }
  }
  if (key === 'Escape' && !anyModifier) {
    return options.moving ? null : { kind: 'input', preventDefault: true }
  }
  const [, nextKey] = getChipNavigationKeys(options.rtl ? 'rtl' : 'ltr')
  if (key === nextKey && !anyModifier) {
    return options.last ? { kind: 'input', preventDefault: true } : null
  }
  if (key === ' ' && !options.ctrlKey && !options.metaKey && !options.altKey) {
    return { kind: 'input', preventDefault: false }
  }
  if (key.length === 1) {
    const chip = getChipKeyAction({
      key,
      index: 0,
      chipCount: 1,
      selectedCount: 1,
      direction: options.rtl ? 'rtl' : 'ltr',
      ctrlKey: options.ctrlKey,
      metaKey: options.metaKey,
      altKey: options.altKey,
    })
    if (chip.kind === 'focus' && chip.nextIndex === undefined) {
      return { kind: 'input', preventDefault: false }
    }
  }
  return null
}

/**
 * After a keyboard removal, a removal key arriving in the same task is ignored (VoiceOver sends
 * a second Backspace). The DOM layer arms it and releases it once the task's microtasks run.
 */
export class RemovalKeyGuard {
  private armed = false

  arm() {
    this.armed = true
  }

  release() {
    this.armed = false
  }

  get blocked() {
    return this.armed
  }
}

// ---------------------------------------------------------------------------------------------
// Texts
// ---------------------------------------------------------------------------------------------

/** The texts both components share. `{name}` and `{count}` are replaced. */
export interface TagListLabels {
  /** Announced when one tag is removed. */
  removed: string
  /** Announced when several tags are removed in one gesture. */
  removedCount: string
  /** The `aria-label` of TagRemove, read before the tag's text. */
  remove: string
}

export const DEFAULT_TAG_LIST_LABELS: TagListLabels = {
  removed: '{name} removed',
  removedCount: '{count} tags removed',
  remove: 'Remove',
}

/** The texts with the given ones replacing the defaults; an `undefined` one is ignored. */
export function mergeTagListLabels<Labels extends object>(
  defaults: Labels,
  labels: Partial<Labels> | undefined,
): Labels {
  const result = { ...defaults }
  if (labels) {
    for (const key of Object.keys(labels) as (keyof Labels)[]) {
      const value = labels[key]
      if (value !== undefined) {
        result[key] = value as Labels[keyof Labels]
      }
    }
  }
  return result
}

/** Replaces the `{placeholder}`s of `template`; an unknown one stays as written. */
export function formatTagListLabel(
  template: string,
  values: Record<string, number | string | null | undefined>,
) {
  return formatPaginationLabel(template, values)
}

function formatCount(count: number, locale: Intl.LocalesArgument | undefined) {
  return new Intl.NumberFormat(locale).format(count)
}

/** The removal text: the tag's name for one, the count for several. */
export function getTagListAnnouncement(
  announcement: { type: 'removed'; names: readonly string[] },
  labels: TagListLabels,
  locale?: Intl.LocalesArgument | undefined,
): string {
  const { names } = announcement
  if (names.length === 0) {
    return ''
  }
  return names.length === 1
    ? formatTagListLabel(labels.removed, { name: names[0] })
    : formatTagListLabel(labels.removedCount, { count: formatCount(names.length, locale) })
}

// ---------------------------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------------------------

/** The state of a tag, as the tag, its content and its text show it. */
export interface TagState {
  highlighted: boolean
  disabled: boolean
  removable: boolean
  moving: boolean
  dropTarget: 'before' | 'after' | null
  dragging: boolean
}

/** The tag's attributes: `data-drop-target` with its position, the flags. */
export const tagStateAttributes = {
  dropTarget: (value: 'before' | 'after' | null) => (value ? { 'data-drop-target': value } : null),
}
