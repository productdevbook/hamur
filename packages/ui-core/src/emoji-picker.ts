import { REASONS, createChangeEventDetails } from './events'
import type { ChangeEventDetails } from './events'
import { getGridListKeyMove } from './grid-list'
import { formatPaginationLabel } from './pagination'
import { getSearchFieldKeyAction } from './search-field'
import { getRange } from './virtualizer'

/**
 * Emoji Picker's model: the data contract, search, skin tone, version filtering, recents, the
 * groups, rows and cells with their indices, the keyboard targets, the virtual window, the texts
 * and the ARIA of the grid. The component bundles no emoji data: it takes it through `data`.
 */

export interface EmojiData {
  locale: string
  version: number
  groups: { id: string; label: string }[]
  emojis: {
    emoji?: string
    name: string
    tags?: string[]
    shortcodes?: string[]
    group: string
    version: number
    skins?: Partial<Record<'light' | 'medium-light' | 'medium' | 'medium-dark' | 'dark', string>>
    id?: string
    src?: string
  }[]
}

export type EmojiDataEntry = EmojiData['emojis'][number]
export type EmojiDataGroup = EmojiData['groups'][number]

export type EmojiPickerDataSource = EmojiData | (() => EmojiData | Promise<EmojiData>)

export const EMOJI_PICKER_SKIN_TONES = [
  'none',
  'light',
  'medium-light',
  'medium',
  'medium-dark',
  'dark',
] as const

export type EmojiPickerSkinTone = (typeof EMOJI_PICKER_SKIN_TONES)[number]

export const EMOJI_PICKER_RECENT_GROUP = 'recent'
export const EMOJI_PICKER_RESULTS_GROUP = 'search-results'
export const EMOJI_PICKER_FLAGS_GROUP = 'flags'
export const EMOJI_PICKER_DEFAULT_COLUMNS = 8
export const EMOJI_PICKER_ROW_HEIGHT = 32
export const EMOJI_PICKER_LABEL_HEIGHT = 28
export const EMOJI_PICKER_PAGE_ROWS = 5

export type EmojiPickerLoadStatus = 'loading' | 'ready' | 'error'

export function isEmojiPickerSkinTone(value: unknown): value is EmojiPickerSkinTone {
  return EMOJI_PICKER_SKIN_TONES.includes(value as EmojiPickerSkinTone)
}

// ---------------------------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------------------------

export type EmojiPickerSelectReason = typeof REASONS.itemPress | typeof REASONS.keyboard
export type EmojiPickerValueReason = EmojiPickerSelectReason
export type EmojiPickerSearchReason =
  | typeof REASONS.inputChange
  | typeof REASONS.clearPress
  | typeof REASONS.escapeKey
export type EmojiPickerSkinToneReason =
  | typeof REASONS.itemPress
  | typeof REASONS.keyboard
  | typeof REASONS.none

export type EmojiPickerSelectEventDetails = ChangeEventDetails<EmojiPickerSelectReason>
export type EmojiPickerValueEventDetails = ChangeEventDetails<EmojiPickerValueReason>
export type EmojiPickerSearchEventDetails = ChangeEventDetails<EmojiPickerSearchReason>
export type EmojiPickerSkinToneEventDetails = ChangeEventDetails<EmojiPickerSkinToneReason>

export function createEmojiPickerSelectDetails(
  reason: EmojiPickerSelectReason,
  event?: Event | undefined,
  trigger?: Element | undefined,
): EmojiPickerSelectEventDetails {
  return createChangeEventDetails(reason, event, trigger)
}

/** What `onEmojiSelect` receives. */
export interface EmojiPickerEmoji {
  /** The glyph with the current skin tone applied; empty for a custom emoji. */
  emoji: string
  /** The glyph without a skin tone; empty for a custom emoji. */
  neutral: string
  /** What `value` and `recent` hold: the neutral glyph, or a custom emoji's `id`. */
  value: string
  name: string
  group: string
  version: number
  skinTone: EmojiPickerSkinTone
  skins: EmojiDataEntry['skins']
  /** The custom entry, `null` for a native emoji. */
  custom: EmojiDataEntry | null
}

// ---------------------------------------------------------------------------------------------
// Texts
// ---------------------------------------------------------------------------------------------

export interface EmojiPickerLabels {
  /** The name of the grid. */
  emoji: string
  /** The name of the search field. */
  search: string
  /** The label of the group that replaces the others while a search is active. */
  searchResults: string
  /** The name of the category bar. */
  categories: string
  /** The name of the skin tone group. */
  skinTone: string
  /** The name of each skin tone radio. */
  skinTones: Record<EmojiPickerSkinTone, string>
  /** The label of the recent group. */
  recent: string
  /** The name of the search clear button. */
  clear: string
  /** Announced when a search finds emoji; `{count}` is replaced. */
  resultCount: string
  /** Announced when a search finds none. */
  noResults: string
  /** Announced when the data could not be loaded. */
  loadFailed: string
}

export type EmojiPickerLabelsInput = Partial<Omit<EmojiPickerLabels, 'skinTones'>> & {
  skinTones?: Partial<EmojiPickerLabels['skinTones']> | undefined
}

export const DEFAULT_EMOJI_PICKER_LABELS: EmojiPickerLabels = {
  emoji: 'Emoji',
  search: 'Search emoji',
  searchResults: 'Search results',
  categories: 'Emoji categories',
  skinTone: 'Skin tone',
  skinTones: {
    none: 'Default',
    light: 'Light',
    'medium-light': 'Medium light',
    medium: 'Medium',
    'medium-dark': 'Medium dark',
    dark: 'Dark',
  },
  recent: 'Recent',
  clear: 'Clear search',
  resultCount: '{count} emoji found',
  noResults: 'No emoji found',
  loadFailed: 'Emoji could not be loaded',
}

/** The texts with the given ones replacing the defaults; an `undefined` override is ignored. */
export function getEmojiPickerLabels(labels: EmojiPickerLabelsInput | undefined): EmojiPickerLabels {
  const result: EmojiPickerLabels = {
    ...DEFAULT_EMOJI_PICKER_LABELS,
    skinTones: { ...DEFAULT_EMOJI_PICKER_LABELS.skinTones },
  }
  if (!labels) {
    return result
  }
  for (const key of Object.keys(labels) as (keyof EmojiPickerLabelsInput)[]) {
    const value = labels[key]
    if (value === undefined) {
      continue
    }
    if (key === 'skinTones') {
      for (const tone of EMOJI_PICKER_SKIN_TONES) {
        const text = (value as Partial<EmojiPickerLabels['skinTones']>)[tone]
        if (text !== undefined) {
          result.skinTones[tone] = text
        }
      }
    } else {
      ;(result as unknown as Record<string, unknown>)[key] = value
    }
  }
  return result
}

/** Replaces the `{placeholder}`s of `template`; an unknown one stays as written. */
export function formatEmojiPickerLabel(
  template: string,
  values: Record<string, number | string | null | undefined>,
) {
  return formatPaginationLabel(template, values)
}

/** What the status region says: nothing while loading or before a search. */
export function getEmojiPickerStatusText(options: {
  status: EmojiPickerLoadStatus
  searching: boolean
  count: number
  labels: EmojiPickerLabels
}) {
  const { status, searching, count, labels } = options
  if (status === 'error') {
    return labels.loadFailed
  }
  if (status !== 'ready' || !searching) {
    return ''
  }
  return count === 0 ? labels.noResults : formatEmojiPickerLabel(labels.resultCount, { count })
}

// ---------------------------------------------------------------------------------------------
// Entries, search, skin tone, recents
// ---------------------------------------------------------------------------------------------

export function isEmojiCustom(entry: EmojiDataEntry) {
  return entry.src !== undefined && entry.emoji === undefined
}

/** What `value` and `recent` hold for an entry: its neutral glyph, or a custom emoji's `id`. */
export function getEmojiValue(entry: EmojiDataEntry) {
  return isEmojiCustom(entry) ? (entry.id ?? entry.name) : (entry.emoji ?? entry.name)
}

/** The glyph of an entry with a skin tone applied; entries without that variant keep their own. */
export function applySkinTone(entry: EmojiDataEntry, tone: EmojiPickerSkinTone) {
  if (tone !== 'none') {
    const variant = entry.skins?.[tone]
    if (variant !== undefined) {
      return variant
    }
  }
  return entry.emoji ?? ''
}

const MARKS = /\p{M}/gu

/** A text as search compares it: decomposed, without marks, lower case in the data's locale. */
export function normalizeEmojiText(text: string, locale?: string | undefined) {
  const decomposed = text.normalize('NFD').replace(MARKS, '')
  try {
    return decomposed.toLocaleLowerCase(locale)
  } catch {
    return decomposed.toLowerCase()
  }
}

export interface SearchEmojiOptions {
  /** Replaces the match: whether `emoji` matches `query` (the trimmed query as typed). */
  filter?: ((emoji: EmojiDataEntry, query: string) => boolean) | undefined
}

/**
 * The entries in which every word of `query` starts a word of their name, tags or shortcodes, in
 * the data's order. A query word written in a script without spaces (Han, Kana, Thai, Lao, Khmer,
 * Myanmar and the like) matches anywhere in the text. An empty query matches every entry.
 */
export function searchEmoji(
  data: Pick<EmojiData, 'emojis' | 'locale'>,
  query: string,
  options?: SearchEmojiOptions | undefined,
): EmojiDataEntry[] {
  const trimmed = query.trim()
  if (trimmed === '') {
    return data.emojis.slice()
  }
  const { filter } = options ?? {}
  if (filter) {
    return data.emojis.filter((entry) => filter(entry, trimmed))
  }
  const words = normalizeEmojiText(trimmed, data.locale).split(/\s+/)
  return data.emojis.filter((entry) => {
    const haystack = normalizeEmojiText(
      [entry.name, ...(entry.tags ?? []), ...(entry.shortcodes ?? [])].join(' '),
      data.locale,
    )
    return words.every((word) => matchesWord(haystack, word))
  })
}

const UNSPACED_SCRIPTS =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}\p{Script=Tibetan}\p{Script=Bopomofo}]/u
const ENDS_IN_WORD_CHARACTER = /[\p{L}\p{N}]$/u

function matchesWord(haystack: string, word: string) {
  if (UNSPACED_SCRIPTS.test(word)) {
    return haystack.includes(word)
  }
  for (let at = haystack.indexOf(word); at !== -1; at = haystack.indexOf(word, at + 1)) {
    if (at === 0 || !ENDS_IN_WORD_CHARACTER.test(haystack.slice(0, at))) {
      return true
    }
  }
  return false
}

/** The recent list with `value` moved to the front, without duplicates, cut to `limit`. */
export function addRecent(list: readonly string[], value: string, limit: number) {
  const next = [value, ...list.filter((entry) => entry !== value)]
  return next.slice(0, Math.max(0, Math.floor(limit)))
}

export interface EmojiPickerSupport {
  /** The highest Emoji version the platform draws; `null` hides nothing. */
  version: number | null
  /** Whether flags are drawn. */
  flags: boolean
}

export const EMOJI_PICKER_FULL_SUPPORT: EmojiPickerSupport = { version: null, flags: true }

export function isEmojiSupported(entry: EmojiDataEntry, support: EmojiPickerSupport) {
  if (isEmojiCustom(entry)) {
    return true
  }
  if (support.version !== null && entry.version > support.version) {
    return false
  }
  return support.flags || entry.group !== EMOJI_PICKER_FLAGS_GROUP
}

// ---------------------------------------------------------------------------------------------
// The model
// ---------------------------------------------------------------------------------------------

export interface EmojiPickerCell {
  /** Unique in the picker: the group and the value. */
  key: string
  /** The position among all cells, from `0`. */
  index: number
  /** The row among all rows, from `0`. */
  rowIndex: number
  /** The column in its row, from `0`. */
  columnIndex: number
  group: string
  entry: EmojiDataEntry
  /** The glyph with the skin tone applied; empty for a custom emoji. */
  emoji: string
  name: string
  value: string
  custom: boolean
}

export interface EmojiPickerRow {
  /** The position among all rows, from `0`. */
  index: number
  group: string
  cells: EmojiPickerCell[]
  /** Virtualized: pixels of the group's rows not rendered before this one. */
  before?: number | undefined
  /** Virtualized: pixels of the group's rows not rendered after this one. */
  after?: number | undefined
}

export interface EmojiPickerGroup {
  id: string
  label: string
  rows: EmojiPickerRow[]
  count: number
}

export interface EmojiPickerModel {
  groups: EmojiPickerGroup[]
  rows: EmojiPickerRow[]
  cells: EmojiPickerCell[]
  columns: number
}

export interface EmojiPickerModelOptions {
  data: EmojiData
  columns: number
  /** The group ids to show, in order; every group of the data by default. */
  groups?: readonly string[] | undefined
  search?: string | undefined
  skinTone?: EmojiPickerSkinTone | undefined
  recent?: readonly string[] | undefined
  support?: EmojiPickerSupport | undefined
  filter?: SearchEmojiOptions['filter']
  labels?: EmojiPickerLabels | undefined
}

export function normalizeEmojiPickerColumns(columns: number | undefined) {
  const value = Math.floor(columns ?? EMOJI_PICKER_DEFAULT_COLUMNS)
  return value >= 1 ? value : EMOJI_PICKER_DEFAULT_COLUMNS
}

function visibleGroupIds(data: EmojiData, groups: readonly string[] | undefined) {
  if (!groups) {
    return data.groups
  }
  const byId = new Map(data.groups.map((group) => [group.id, group]))
  const result: EmojiDataGroup[] = []
  for (const id of groups) {
    const group = byId.get(id)
    if (group) {
      result.push(group)
    }
  }
  return result
}

interface DraftGroup {
  id: string
  label: string
  entries: EmojiDataEntry[]
}

function draftGroups(options: EmojiPickerModelOptions): DraftGroup[] {
  const { data } = options
  const support = options.support ?? EMOJI_PICKER_FULL_SUPPORT
  const labels = options.labels ?? DEFAULT_EMOJI_PICKER_LABELS
  const allowed = visibleGroupIds(data, options.groups)
  const allowedIds = new Set(allowed.map((group) => group.id))
  const query = (options.search ?? '').trim()
  if (query !== '') {
    const entries = searchEmoji(data, query, { filter: options.filter }).filter(
      (entry) => allowedIds.has(entry.group) && isEmojiSupported(entry, support),
    )
    return entries.length === 0
      ? []
      : [{ id: EMOJI_PICKER_RESULTS_GROUP, label: labels.searchResults, entries }]
  }
  const byGroup = new Map<string, EmojiDataEntry[]>()
  for (const entry of data.emojis) {
    if (!allowedIds.has(entry.group) || !isEmojiSupported(entry, support)) {
      continue
    }
    const list = byGroup.get(entry.group)
    if (list) {
      list.push(entry)
    } else {
      byGroup.set(entry.group, [entry])
    }
  }
  const drafts: DraftGroup[] = []
  const recent = options.recent ?? []
  if (recent.length > 0) {
    const byValue = new Map<string, EmojiDataEntry>()
    for (const list of byGroup.values()) {
      for (const entry of list) {
        byValue.set(getEmojiValue(entry), entry)
      }
    }
    const entries: EmojiDataEntry[] = []
    for (const value of recent) {
      const entry = byValue.get(value)
      if (entry) {
        entries.push(entry)
      }
    }
    if (entries.length > 0) {
      drafts.push({ id: EMOJI_PICKER_RECENT_GROUP, label: labels.recent, entries })
    }
  }
  for (const group of allowed) {
    const entries = byGroup.get(group.id)
    if (entries) {
      drafts.push({ id: group.id, label: group.label, entries })
    }
  }
  return drafts
}

/** The groups, rows and cells the picker renders, with every index the grid's ARIA needs. */
export function getEmojiPickerModel(options: EmojiPickerModelOptions): EmojiPickerModel {
  const columns = normalizeEmojiPickerColumns(options.columns)
  const tone = options.skinTone ?? 'none'
  const groups: EmojiPickerGroup[] = []
  const rows: EmojiPickerRow[] = []
  const cells: EmojiPickerCell[] = []
  for (const draft of draftGroups(options)) {
    const group: EmojiPickerGroup = {
      id: draft.id,
      label: draft.label,
      rows: [],
      count: draft.entries.length,
    }
    for (let start = 0; start < draft.entries.length; start += columns) {
      const row: EmojiPickerRow = { index: rows.length, group: draft.id, cells: [] }
      for (const entry of draft.entries.slice(start, start + columns)) {
        const value = getEmojiValue(entry)
        const cell: EmojiPickerCell = {
          key: `${draft.id}:${value}`,
          index: cells.length,
          rowIndex: row.index,
          columnIndex: row.cells.length,
          group: draft.id,
          entry,
          emoji: applySkinTone(entry, tone),
          name: entry.name,
          value,
          custom: isEmojiCustom(entry),
        }
        row.cells.push(cell)
        cells.push(cell)
      }
      group.rows.push(row)
      rows.push(row)
    }
    groups.push(group)
  }
  return { groups, rows, cells, columns }
}

export interface EmojiPickerCategory {
  id: string
  label: string
}

/** The groups the category bar lists: those of the data that hold a shown emoji, then `recent`. */
export function getEmojiPickerCategories(
  options: Omit<EmojiPickerModelOptions, 'search' | 'filter'>,
): EmojiPickerCategory[] {
  return draftGroups({ ...options, search: '' }).map(({ id, label }) => ({ id, label }))
}

export function getEmojiPickerEmoji(
  cell: Pick<EmojiPickerCell, 'entry' | 'emoji' | 'value' | 'custom'>,
  tone: EmojiPickerSkinTone,
): EmojiPickerEmoji {
  const { entry } = cell
  return {
    emoji: cell.emoji,
    neutral: cell.custom ? '' : (entry.emoji ?? ''),
    value: cell.value,
    name: entry.name,
    group: entry.group,
    version: entry.version,
    skinTone: tone,
    skins: entry.skins,
    custom: cell.custom ? entry : null,
  }
}

// ---------------------------------------------------------------------------------------------
// Keys
// ---------------------------------------------------------------------------------------------

export interface EmojiPickerKeyModifiers {
  shiftKey: boolean
  ctrlKey: boolean
  metaKey: boolean
  altKey: boolean
}

export type EmojiPickerGridMove =
  | 'next'
  | 'previous'
  | 'up'
  | 'down'
  | 'lineStart'
  | 'lineEnd'
  | 'first'
  | 'last'
  | 'pageUp'
  | 'pageDown'

/** The move a navigation key makes in the grid; `null` for any other key. */
export function getEmojiPickerKeyMove(options: {
  key: string
  modifiers: EmojiPickerKeyModifiers
  direction: 'ltr' | 'rtl'
}): EmojiPickerGridMove | null {
  return getGridListKeyMove({
    key: options.key,
    modifiers: options.modifiers,
    layout: 'grid',
    orientation: 'vertical',
    direction: options.direction,
  })
}

/**
 * The cell a move lands on: its index, `'search'` for Up from the first row, `null` for no move.
 * Up and Down keep the column, clamped to the last cell of a shorter row; the page moves go
 * `pageRows` rows. `from` is `-1` before any cell is the tab stop.
 */
export function getEmojiPickerTarget(options: {
  move: EmojiPickerGridMove
  from: number
  model: Pick<EmojiPickerModel, 'cells' | 'rows'>
  pageRows?: number | undefined
}): number | 'search' | null {
  const { move, from, model } = options
  const { cells, rows } = model
  if (cells.length === 0) {
    return null
  }
  if (from < 0 || from >= cells.length) {
    return move === 'last' ? cells.length - 1 : 0
  }
  const cell = cells[from]!
  const row = rows[cell.rowIndex]!
  const inRow = (target: EmojiPickerRow | undefined, column: number) =>
    target ? target.cells[Math.min(column, target.cells.length - 1)]!.index : null
  const pageRows = Math.max(1, options.pageRows ?? EMOJI_PICKER_PAGE_ROWS)
  switch (move) {
    case 'next':
      return from + 1 < cells.length ? from + 1 : null
    case 'previous':
      return from > 0 ? from - 1 : null
    case 'up':
      return cell.rowIndex === 0 ? 'search' : inRow(rows[cell.rowIndex - 1], cell.columnIndex)
    case 'down':
      return inRow(rows[cell.rowIndex + 1], cell.columnIndex)
    case 'lineStart':
      return row.cells[0]!.index
    case 'lineEnd':
      return row.cells[row.cells.length - 1]!.index
    case 'first':
      return 0
    case 'last':
      return cells.length - 1
    case 'pageUp':
      return inRow(rows[Math.max(0, cell.rowIndex - pageRows)], cell.columnIndex)
    case 'pageDown':
      return inRow(rows[Math.min(rows.length - 1, cell.rowIndex + pageRows)], cell.columnIndex)
  }
}

/** Whether a key types a character: the grid hands it to the search field. */
export function isEmojiPickerPrintableKey(
  key: string,
  modifiers: Pick<EmojiPickerKeyModifiers, 'ctrlKey' | 'metaKey' | 'altKey'>,
) {
  if (modifiers.ctrlKey || modifiers.metaKey || modifiers.altKey || key === ' ') {
    return false
  }
  return [...key].length === 1
}

export function isEmojiPickerSelectKey(key: string) {
  return key === 'Enter' || key === ' '
}

export type EmojiPickerSearchKeyAction = 'clear' | 'enter-grid' | 'none'

/**
 * What a `keydown` in the search field does: Escape clears a filled field and leaves an empty one
 * to the host, Down enters the grid, and Down or Up take a combobox's highlight in `keepSearchFocus`.
 */
export function getEmojiPickerSearchKeyAction(options: {
  key: string
  composing: boolean
  value: string
  readOnly: boolean
  disabled: boolean
}): EmojiPickerSearchKeyAction {
  const { key, composing } = options
  if (composing) {
    return 'none'
  }
  if (key === 'ArrowDown') {
    return 'enter-grid'
  }
  return getSearchFieldKeyAction({ ...options, hasOnSearch: false }) === 'clear' ? 'clear' : 'none'
}

export function getEmojiPickerCategoryTarget(options: {
  key: string
  from: number
  count: number
  direction: 'ltr' | 'rtl'
}): number | null {
  const { key, from, count, direction } = options
  if (count === 0) {
    return null
  }
  const forward = direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight'
  const backward = direction === 'rtl' ? 'ArrowRight' : 'ArrowLeft'
  if (key === forward) {
    return (from + 1) % count
  }
  if (key === backward) {
    return (from - 1 + count) % count
  }
  if (key === 'Home') {
    return 0
  }
  if (key === 'End') {
    return count - 1
  }
  return null
}

// ---------------------------------------------------------------------------------------------
// The virtual window
// ---------------------------------------------------------------------------------------------

export interface EmojiPickerWindow {
  groups: EmojiPickerGroup[]
  /** Pixels of the groups before the first rendered one. */
  before: number
  /** Pixels of the groups after the last rendered one. */
  after: number
  /** The height of everything. */
  total: number
}

interface Entry {
  group: number
  row: number
}

function layoutEntries(model: Pick<EmojiPickerModel, 'groups'>, rowHeight: number, labelHeight: number) {
  const entries: Entry[] = []
  const offsets: number[] = []
  let offset = 0
  model.groups.forEach((group, groupIndex) => {
    entries.push({ group: groupIndex, row: -1 })
    offsets.push(offset)
    offset += labelHeight
    group.rows.forEach((_, rowIndex) => {
      entries.push({ group: groupIndex, row: rowIndex })
      offsets.push(offset)
      offset += rowHeight
    })
  })
  offsets.push(offset)
  return { entries, offsets, total: offset }
}

/** The offset of a row from the top of the list, for scrolling it into view. */
export function getEmojiPickerRowOffset(
  model: Pick<EmojiPickerModel, 'groups'>,
  rowIndex: number,
  rowHeight: number,
  labelHeight: number,
) {
  let offset = 0
  for (const group of model.groups) {
    offset += labelHeight
    const first = group.rows[0]?.index ?? 0
    if (rowIndex < first + group.rows.length) {
      return offset + (rowIndex - first) * rowHeight
    }
    offset += group.rows.length * rowHeight
  }
  return offset
}

/** The offset of a group's label from the top of the list. */
export function getEmojiPickerGroupOffset(
  model: Pick<EmojiPickerModel, 'groups'>,
  groupId: string,
  rowHeight: number,
  labelHeight: number,
) {
  let offset = 0
  for (const group of model.groups) {
    if (group.id === groupId) {
      return offset
    }
    offset += labelHeight + group.rows.length * rowHeight
  }
  return null
}

/** The id of the group at the top of a scrolled list. */
export function getEmojiPickerGroupAt(
  model: Pick<EmojiPickerModel, 'groups'>,
  offset: number,
  rowHeight: number,
  labelHeight: number,
) {
  let top = 0
  for (const group of model.groups) {
    const end = top + labelHeight + group.rows.length * rowHeight
    if (offset < end) {
      return group.id
    }
    top = end
  }
  return model.groups[model.groups.length - 1]?.id ?? null
}

/**
 * The rows to render for a scroll position: the viewport plus the overscan, the label of every
 * group that has a rendered row, and the extra row the keyboard focus sits on.
 */
export function getEmojiPickerWindow(options: {
  model: Pick<EmojiPickerModel, 'groups'>
  offset: number
  viewport: number
  rowHeight: number
  labelHeight: number
  overscan?: number | undefined
  minRows?: number | undefined
  keepRow?: number | null | undefined
}): EmojiPickerWindow {
  const { model, rowHeight, labelHeight } = options
  const { entries, offsets, total } = layoutEntries(model, rowHeight, labelHeight)
  const ledger = {
    offsetOf: (index: number) => offsets[Math.min(index, offsets.length - 1)] ?? total,
    indexAtOffset(offset: number) {
      let low = 0
      let high = entries.length - 1
      while (low < high) {
        const mid = (low + high + 1) >> 1
        if (offsets[mid]! <= offset) {
          low = mid
        } else {
          high = mid - 1
        }
      }
      return low
    },
  }
  const range = getRange({
    offset: options.offset,
    viewport: options.viewport,
    overscanPx: options.overscan ?? rowHeight * 4,
    minRows: options.minRows ?? 12,
    direction: 'none',
    count: entries.length,
    ledger,
  })
  const shown = new Set<number>()
  for (let index = range.start; index < range.end; index += 1) {
    shown.add(index)
  }
  if (options.keepRow != null) {
    entries.forEach((entry, index) => {
      if (entry.row >= 0 && model.groups[entry.group]!.rows[entry.row]!.index === options.keepRow) {
        shown.add(index)
      }
    })
  }
  const result: EmojiPickerGroup[] = []
  let before = 0
  let gap = 0
  model.groups.forEach((group, groupIndex) => {
    const own: number[] = []
    entries.forEach((entry, index) => {
      if (entry.group === groupIndex && entry.row >= 0 && shown.has(index)) {
        own.push(entry.row)
      }
    })
    const groupHeight = labelHeight + group.rows.length * rowHeight
    if (own.length === 0) {
      if (result.length === 0) {
        before += groupHeight
      } else {
        gap += groupHeight
      }
      return
    }
    if (gap > 0) {
      const rows = result[result.length - 1]!.rows
      rows[rows.length - 1]!.after! += gap
      gap = 0
    }
    const first = Math.min(...own)
    const last = Math.max(...own)
    const rows = group.rows.slice(first, last + 1).map((row) => ({ ...row }))
    rows[0]!.before = first * rowHeight
    rows[rows.length - 1]!.after = (group.rows.length - 1 - last) * rowHeight
    result.push({ ...group, rows })
  })
  return { groups: result, before, after: gap, total }
}

// ---------------------------------------------------------------------------------------------
// ARIA
// ---------------------------------------------------------------------------------------------

export function getEmojiPickerGridAriaProps(options: { rowCount: number; columns: number }) {
  return {
    role: 'grid',
    'aria-rowcount': String(options.rowCount),
    'aria-colcount': String(options.columns),
  }
}

export function getEmojiPickerRowAriaProps(row: Pick<EmojiPickerRow, 'index'>) {
  return { role: 'row', 'aria-rowindex': String(row.index + 1) }
}

export function getEmojiPickerCellAriaProps(options: {
  cell: Pick<EmojiPickerCell, 'columnIndex' | 'name'>
  selectable: boolean
  selected: boolean
  locale: string | undefined
}) {
  const { cell } = options
  return {
    role: 'gridcell',
    'aria-label': cell.name,
    'aria-colindex': String(cell.columnIndex + 1),
    'aria-selected': options.selectable ? String(options.selected) : undefined,
    lang: options.locale,
  }
}

export function getEmojiPickerSkinToneAriaProps(tone: EmojiPickerSkinTone, labels: EmojiPickerLabels) {
  return { role: 'radio', 'aria-label': labels.skinTones[tone] }
}
