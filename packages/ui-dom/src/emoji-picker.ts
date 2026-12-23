import {
  EMOJI_PICKER_DEFAULT_COLUMNS,
  EMOJI_PICKER_FLAGS_GROUP,
  EMOJI_PICKER_FULL_SUPPORT,
  EMOJI_PICKER_LABEL_HEIGHT,
  EMOJI_PICKER_PAGE_ROWS,
  EMOJI_PICKER_ROW_HEIGHT,
  EMOJI_PICKER_SKIN_TONES,
  REASONS,
  createEmojiPickerSelectDetails,
  getEmojiPickerCategories,
  getEmojiPickerCategoryTarget,
  getEmojiPickerEmoji,
  getEmojiPickerGroupAt,
  getEmojiPickerGroupOffset,
  getEmojiPickerKeyMove,
  getEmojiPickerLabels,
  getEmojiPickerModel,
  getEmojiPickerRowOffset,
  getEmojiPickerSearchKeyAction,
  getEmojiPickerStatusText,
  getEmojiPickerTarget,
  getEmojiPickerWindow,
  isEmojiPickerPrintableKey,
  isEmojiPickerSelectKey,
  styleToString,
} from '@hamur/ui-core'
import type {
  EmojiData,
  EmojiPickerCategory,
  EmojiPickerCell,
  EmojiPickerDataSource,
  EmojiPickerEmoji,
  EmojiPickerLabels,
  EmojiPickerLabelsInput,
  EmojiPickerLoadStatus,
  EmojiPickerModel,
  EmojiPickerSearchReason,
  EmojiPickerSelectEventDetails,
  EmojiPickerSelectReason,
  EmojiPickerSkinTone,
  EmojiPickerSkinToneReason,
  EmojiPickerSupport,
  EmojiPickerWindow,
} from '@hamur/ui-core'
import {
  defineOptions,
  definePrimitive,
  hiddenInput,
  fieldControl,
  opt,
  pressable,
} from '@hamur/ui-core/primitive/index'
import type { Context, PartTree } from '@hamur/ui-core/primitive/index'
import { platform } from '@hamur/ui-utils/platform'
import { ownerDocument } from '@hamur/ui-utils/owner'
import { closest, contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { LiveStatus } from './live-status'

/**
 * The DOM glue of Emoji Picker: the data load, the version probe, the roving tab stop of the
 * grid, its keyboard (with the hand-off to the search field and back), the scroll window of the
 * virtualized rows, the scroll spy of the category bar, the skin tone radio group and the status
 * region. The component holds no emoji data: the app passes it as `data`.
 */

export interface EmojiPickerDataProbe {
  /** Whether the platform draws `glyph` as one color emoji, `null` when it cannot be known. */
  (glyph: string): boolean | null
}

const PROBE_FONT =
  '28px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji","Twemoji Mozilla",sans-serif'

/** A probe that draws the glyph on a canvas in two colors: a color emoji does not take either. */
export function createCanvasEmojiProbe(doc: Document): EmojiPickerDataProbe | null {
  if (platform.env.jsdom) {
    return null
  }
  const canvas = doc.createElement('canvas')
  canvas.width = 48
  canvas.height = 48
  let context: CanvasRenderingContext2D | null = null
  try {
    context = canvas.getContext('2d', { willReadFrequently: true })
  } catch {
    context = null
  }
  if (!context) {
    return null
  }
  const draw = context
  draw.textBaseline = 'top'
  draw.font = PROBE_FONT
  return (glyph) => {
    if (draw.measureText(glyph).width > 28 * 1.6) {
      return false
    }
    const read = (color: string) => {
      draw.clearRect(0, 0, 48, 48)
      draw.fillStyle = color
      draw.fillText(glyph, 0, 0)
      return draw.getImageData(0, 0, 48, 48).data
    }
    const red = read('#ff0000')
    const blue = read('#0000ff')
    let drawn = false
    for (let index = 0; index < red.length; index += 1) {
      if (red[index] !== blue[index]) {
        return false
      }
      if (index % 4 === 3 && red[index] !== 0) {
        drawn = true
      }
    }
    return drawn
  }
}

/**
 * What the platform draws, read from the data itself: one probe per Emoji version found in the
 * data (the first entry of that version), and one for the first flag. The version is the highest
 * one whose probe draws with every lower one drawing; it is `null` (nothing hidden) when no probe
 * can be made or none draws.
 */
export function detectSupportedEmojiVersion(
  data: EmojiData,
  probe?: EmojiPickerDataProbe | null | undefined,
  doc?: Document | undefined,
): EmojiPickerSupport {
  const draws = probe === undefined ? createCanvasEmojiProbe(doc ?? document) : probe
  if (!draws) {
    return EMOJI_PICKER_FULL_SUPPORT
  }
  const firstOfVersion = new Map<number, string>()
  let flag: string | undefined
  for (const entry of data.emojis) {
    if (entry.emoji === undefined) {
      continue
    }
    if (entry.group === EMOJI_PICKER_FLAGS_GROUP) {
      flag ??= entry.emoji
    } else if (!firstOfVersion.has(entry.version)) {
      firstOfVersion.set(entry.version, entry.emoji)
    }
  }
  let version: number | null = null
  let anyDrawn = false
  for (const current of [...firstOfVersion.keys()].sort((a, b) => a - b)) {
    const result = draws(firstOfVersion.get(current)!)
    if (result === null) {
      return EMOJI_PICKER_FULL_SUPPORT
    }
    if (!result) {
      break
    }
    anyDrawn = true
    version = current
  }
  const flags = flag === undefined ? true : draws(flag) !== false
  return { version: anyDrawn ? version : null, flags }
}

// ---------------------------------------------------------------------------------------------
// The view
// ---------------------------------------------------------------------------------------------

// A hydrating tree attaches its rows in no fixed order, and the last row of a group can be shorter.
function firstInDocument(elements: Set<HTMLElement>) {
  let first: HTMLElement | undefined
  for (const element of elements) {
    if (!first || first.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_PRECEDING) {
      first = element
    }
  }
  return first
}

export interface EmojiPickerBox {
  cache: { deps: readonly unknown[]; view: EmojiPickerView } | undefined
  items: Map<string, HTMLElement>
  keys: WeakMap<Element, string>
  rows: Set<HTMLElement>
  labels: Set<HTMLElement>
  tones: Map<EmojiPickerSkinTone, HTMLElement>
  categories: Map<string, HTMLElement>
  viewport: HTMLElement | null
  list: HTMLElement | null
  search: HTMLInputElement | null
  pendingFocus: string | null
  bump: (() => void) | undefined
}

interface EmojiPickerStateView {
  readonly data: EmojiData | null
  readonly status: EmojiPickerLoadStatus
  readonly support: EmojiPickerSupport | null
  readonly search: string
  readonly skinTone: EmojiPickerSkinTone
  readonly value: string | null
  readonly highlightedKey: string | null
  readonly hoveredKey: string | null
  readonly cellFocused: boolean
  readonly categoryStop: string | null
  readonly currentGroup: string | null
  readonly scrollRow: number
  readonly viewportRows: number
  readonly rowHeight: number
  readonly labelHeight: number
  readonly revision: number
  readonly box: EmojiPickerBox
}

export interface EmojiPickerView {
  readonly status: EmojiPickerLoadStatus
  readonly data: EmojiData | null
  readonly model: EmojiPickerModel
  readonly categories: EmojiPickerCategory[]
  /** The groups to render: all of them, or the rows near the scroll position when virtualized. */
  readonly window: EmojiPickerWindow
  readonly labels: EmojiPickerLabels
  readonly searching: boolean
  readonly count: number
  readonly empty: boolean
  readonly rowHeight: number
  readonly labelHeight: number
  /** The cell that holds the tab stop. */
  readonly tabStopKey: string | null
  /** The highlighted cell: the one with focus, or in `keepSearchFocus` the active descendant. */
  readonly highlightedCell: EmojiPickerCell | null
  /** The hovered cell, else the highlighted one. */
  readonly activeCell: EmojiPickerCell | null
  readonly currentGroup: string | null
}

const EMPTY_MODEL: EmojiPickerModel = { groups: [], rows: [], cells: [], columns: 1 }
const NO_RECENT: readonly string[] = []
const labelCache = new WeakMap<object, EmojiPickerLabels>()
const DEFAULT_LABELS = /* @__PURE__ */ getEmojiPickerLabels(undefined)

function labelsOf(input: EmojiPickerLabelsInput | undefined) {
  if (!input) {
    return DEFAULT_LABELS
  }
  let merged = labelCache.get(input)
  if (!merged) {
    labelCache.set(input, (merged = getEmojiPickerLabels(input)))
  }
  return merged
}

const sameDeps = (a: readonly unknown[], b: readonly unknown[]) =>
  a.length === b.length && a.every((entry, index) => Object.is(entry, b[index]))

/** What the parts render: the model, the categories and the window, memoized by what they read. */
export function getEmojiPickerView(state: EmojiPickerStateView, options: EmojiPickerOptions) {
  const { box } = state
  const columns = options.columns ?? EMOJI_PICKER_DEFAULT_COLUMNS
  const keep = Boolean(options.keepSearchFocus)
  const deps = [
    state.data,
    state.status,
    state.support,
    state.search,
    state.skinTone,
    state.highlightedKey,
    state.hoveredKey,
    state.cellFocused,
    state.currentGroup,
    state.scrollRow,
    state.viewportRows,
    state.rowHeight,
    state.labelHeight,
    columns,
    options.groups,
    options.recent,
    options.filter,
    options.labels,
    options.virtualized,
    keep,
  ]
  if (box.cache && sameDeps(box.cache.deps, deps)) {
    return box.cache.view
  }
  const labels = labelsOf(options.labels)
  const ready = state.status === 'ready' && state.data !== null
  const data = state.data
  const support = state.support ?? undefined
  const shared = {
    columns,
    groups: options.groups,
    skinTone: state.skinTone,
    recent: options.recent ?? NO_RECENT,
    support,
    labels,
  }
  const model = ready
    ? getEmojiPickerModel({ ...shared, data: data!, search: state.search, filter: options.filter })
    : EMPTY_MODEL
  const categories = ready ? getEmojiPickerCategories({ ...shared, data: data! }) : []
  const rowHeight = state.rowHeight || EMOJI_PICKER_ROW_HEIGHT
  const labelHeight = state.labelHeight || EMOJI_PICKER_LABEL_HEIGHT
  const byKey = new Map(model.cells.map((cell) => [cell.key, cell]))
  const highlighted = state.highlightedKey ? (byKey.get(state.highlightedKey) ?? null) : null
  const visible = state.cellFocused || keep
  const highlightedCell = visible ? highlighted : null
  const hovered = state.hoveredKey ? (byKey.get(state.hoveredKey) ?? null) : null
  const searching = state.search.trim() !== ''
  const window: EmojiPickerWindow = options.virtualized
    ? getEmojiPickerWindow({
        model,
        offset: state.scrollRow * rowHeight,
        viewport: (state.viewportRows + 1) * rowHeight,
        rowHeight,
        labelHeight,
        keepRow: highlighted ? highlighted.rowIndex : null,
      })
    : {
        groups: model.groups,
        before: 0,
        after: 0,
        total: 0,
      }
  const view: EmojiPickerView = {
    status: state.status,
    data,
    model,
    categories,
    window,
    labels,
    searching,
    count: model.cells.length,
    empty: ready && model.cells.length === 0,
    rowHeight,
    labelHeight,
    tabStopKey: highlighted?.key ?? model.cells[0]?.key ?? null,
    highlightedCell,
    activeCell: hovered ?? highlightedCell,
    currentGroup: searching ? null : (state.currentGroup ?? categories[0]?.id ?? null),
  }
  box.cache = { deps, view }
  return view
}

// ---------------------------------------------------------------------------------------------
// The controller
// ---------------------------------------------------------------------------------------------

type Ctx = Context<any, any>

const isDirection = (value: unknown): value is 'ltr' | 'rtl' => value === 'rtl'

export class EmojiPickerController {
  private disposed = false
  private generation = 0
  private lastSource: unknown
  private lastVersion: unknown
  private lastSearch: string | undefined
  private lastStatusText = ''
  private readonly status = new LiveStatus()

  constructor(private readonly ctx: Ctx) {}

  private get state() {
    return this.ctx.state as unknown as EmojiPickerStateView
  }

  private get options() {
    return this.ctx.options as unknown as EmojiPickerOptions
  }

  private get box() {
    return this.state.box
  }

  getView() {
    return getEmojiPickerView(this.state, this.options)
  }

  private get direction() {
    return isDirection(this.options.direction) ? 'rtl' : 'ltr'
  }

  private get inert() {
    return Boolean(this.options.disabled)
  }

  private get frozen() {
    return Boolean(this.options.disabled || this.options.readOnly)
  }

  setStatusElement(element: HTMLElement | null) {
    this.status.setStatusElement(element)
  }

  attachRoot() {
    this.disposed = false
    const resumed = this.lastSource
    this.lastSource = undefined
    this.lastVersion = undefined
    this.lastSearch = this.state.search
    const source = this.options.data
    if (typeof source === 'function' && source === resumed) {
      this.lastSource = source
      this.lastVersion = this.options.emojiVersion
    } else {
      this.start()
    }
    const stop = this.ctx.instance.watch((tracker) => {
      const { state, options } = this.ctx.instance.view(tracker) as unknown as {
        state: EmojiPickerStateView
        options: EmojiPickerOptions
      }
      const view = getEmojiPickerView(state, options)
      void state.revision
      const source = options.data
      if (typeof source !== 'function' && source !== this.lastSource) {
        queueMicrotask(() => !this.disposed && this.start())
      } else if (options.emojiVersion !== this.lastVersion) {
        queueMicrotask(() => !this.disposed && this.refreshSupport())
      }
      if (state.search !== this.lastSearch) {
        this.lastSearch = state.search
        queueMicrotask(() => !this.disposed && this.onSearchChanged())
      }
      this.announce(
        getEmojiPickerStatusText({
          status: view.status,
          searching: view.searching,
          count: view.count,
          labels: view.labels,
        }),
      )
    })
    return () => {
      this.disposed = true
      stop()
    }
  }

  private announce(text: string) {
    if (text === '') {
      if (this.lastStatusText !== '') {
        this.status.clear()
        this.lastStatusText = ''
      }
      return
    }
    if (text !== this.lastStatusText) {
      this.lastStatusText = text
      this.status.announce(text)
    }
  }

  private start() {
    const run = (this.generation += 1)
    const source = this.options.data as EmojiPickerDataSource | undefined
    this.lastSource = source
    this.lastVersion = this.options.emojiVersion
    if (!source) {
      return
    }
    const finish = (data: EmojiData) => {
      if (this.disposed || run !== this.generation) {
        return
      }
      this.ctx.instance.batch(() => {
        this.ctx.set('data', data)
        this.ctx.set('support', this.resolveSupport(data))
        this.ctx.set('status', 'ready')
      })
    }
    const fail = () => {
      if (!this.disposed && run === this.generation) {
        this.ctx.set('status', 'error')
      }
    }
    let result: EmojiData | Promise<EmojiData>
    try {
      result = typeof source === 'function' ? source() : source
    } catch {
      fail()
      return
    }
    if (result && typeof (result as Promise<EmojiData>).then === 'function') {
      this.ctx.set('status', 'loading')
      ;(result as Promise<EmojiData>).then(finish, fail)
    } else {
      finish(result as EmojiData)
    }
  }

  private resolveSupport(data: EmojiData): EmojiPickerSupport {
    const version = this.options.emojiVersion
    if (typeof version === 'number') {
      return { version, flags: true }
    }
    const doc = this.box.list ? ownerDocument(this.box.list) : undefined
    return detectSupportedEmojiVersion(data, undefined, doc)
  }

  private refreshSupport() {
    this.lastVersion = this.options.emojiVersion
    const { data } = this.state
    if (data) {
      this.ctx.set('support', this.resolveSupport(data))
    }
  }

  private onSearchChanged() {
    const { box } = this
    this.ctx.instance.batch(() => {
      this.ctx.set('highlightedKey', null)
      this.ctx.set('scrollRow', 0)
    })
    if (box.viewport) {
      box.viewport.scrollTop = 0
    }
    const input = box.search
    if (input && input.value !== this.state.search) {
      input.value = this.state.search
    }
  }

  // -------------------------------------------------------------------------------------------
  // Elements
  // -------------------------------------------------------------------------------------------

  attachViewport(element: HTMLElement) {
    const { box } = this
    box.viewport = element
    const sync = () => this.syncScroll()
    element.addEventListener('scroll', sync, { passive: true })
    const view = element.ownerDocument.defaultView
    let observer: ResizeObserver | undefined
    if (view && typeof view.ResizeObserver === 'function') {
      observer = new view.ResizeObserver(sync)
      observer.observe(element)
    }
    this.syncScroll()
    return () => {
      element.removeEventListener('scroll', sync)
      observer?.disconnect()
      if (box.viewport === element) {
        box.viewport = null
      }
    }
  }

  attachList(element: HTMLElement) {
    this.box.list = element
    return () => {
      if (this.box.list === element) {
        this.box.list = null
      }
    }
  }

  attachSearch(element: HTMLInputElement) {
    this.box.search = element
    if (element.value !== this.state.search) {
      element.value = this.state.search
    }
    return () => {
      if (this.box.search === element) {
        this.box.search = null
      }
    }
  }

  attachItem(key: string, element: HTMLElement) {
    const { box } = this
    box.items.set(key, element)
    box.keys.set(element, key)
    if (this.options.keepSearchFocus) {
      box.bump?.()
    }
    this.flushFocus()
    this.measure()
    return () => {
      if (box.items.get(key) === element) {
        box.items.delete(key)
        if (this.options.keepSearchFocus) {
          box.bump?.()
        }
      }
    }
  }

  attachMeasured(set: Set<HTMLElement>, element: HTMLElement) {
    set.add(element)
    this.measure()
    return () => void set.delete(element)
  }

  attachTone(tone: EmojiPickerSkinTone, element: HTMLElement) {
    this.box.tones.set(tone, element)
    return () => {
      if (this.box.tones.get(tone) === element) {
        this.box.tones.delete(tone)
      }
    }
  }

  attachCategory(id: string, element: HTMLElement) {
    this.box.categories.set(id, element)
    return () => {
      if (this.box.categories.get(id) === element) {
        this.box.categories.delete(id)
      }
    }
  }

  getActiveDescendant() {
    const { highlightedCell } = this.getView()
    return highlightedCell ? this.box.items.get(highlightedCell.key)?.id || undefined : undefined
  }

  // -------------------------------------------------------------------------------------------
  // Scroll and measure
  // -------------------------------------------------------------------------------------------

  private measure() {
    const { box } = this
    const row = firstInDocument(box.rows)
    const label = firstInDocument(box.labels)
    const rowHeight = row ? Math.round(row.offsetHeight) : 0
    const labelHeight = label ? Math.round(label.offsetHeight) : 0
    const changed =
      (rowHeight > 0 && rowHeight !== this.state.rowHeight) ||
      (labelHeight > 0 && labelHeight !== this.state.labelHeight)
    if (!changed) {
      return
    }
    this.ctx.instance.batch(() => {
      if (rowHeight > 0) {
        this.ctx.set('rowHeight', rowHeight)
      }
      if (labelHeight > 0) {
        this.ctx.set('labelHeight', labelHeight)
      }
    })
    this.syncScroll()
  }

  syncScroll() {
    const element = this.box.viewport
    if (!element || this.disposed) {
      return
    }
    const view = this.getView()
    const { rowHeight, labelHeight } = view
    const top = Math.max(0, element.scrollTop)
    const scrollRow = Math.floor(top / rowHeight)
    const viewportRows = Math.ceil(element.clientHeight / rowHeight)
    const group = getEmojiPickerGroupAt(view.model, top, rowHeight, labelHeight)
    this.ctx.instance.batch(() => {
      if (scrollRow !== this.state.scrollRow) {
        this.ctx.set('scrollRow', scrollRow)
      }
      if (viewportRows !== this.state.viewportRows) {
        this.ctx.set('viewportRows', viewportRows)
      }
      if (group !== this.state.currentGroup) {
        this.ctx.set('currentGroup', group)
      }
    })
  }

  private scrollRowIntoView(rowIndex: number) {
    const element = this.box.viewport
    if (!element) {
      return
    }
    const view = this.getView()
    const { rowHeight, labelHeight } = view
    const top = getEmojiPickerRowOffset(view.model, rowIndex, rowHeight, labelHeight)
    const bottom = top + rowHeight
    if (top - labelHeight < element.scrollTop) {
      element.scrollTop = Math.max(0, top - labelHeight)
    } else if (element.clientHeight > 0 && bottom > element.scrollTop + element.clientHeight) {
      element.scrollTop = bottom - element.clientHeight
    }
    this.syncScroll()
  }

  jumpToGroup(id: string) {
    const element = this.box.viewport
    if (!element) {
      return
    }
    const { model, rowHeight, labelHeight } = this.getView()
    const offset = getEmojiPickerGroupOffset(model, id, rowHeight, labelHeight)
    if (offset !== null) {
      element.scrollTop = offset
      this.syncScroll()
    }
  }

  // -------------------------------------------------------------------------------------------
  // Focus
  // -------------------------------------------------------------------------------------------

  private highlight(cell: EmojiPickerCell, focus: boolean) {
    this.ctx.set('highlightedKey', cell.key)
    this.scrollRowIntoView(cell.rowIndex)
    if (focus) {
      this.box.pendingFocus = cell.key
      this.flushFocus()
    } else if (this.options.keepSearchFocus) {
      this.box.bump?.()
    }
  }

  flushFocus() {
    const { box } = this
    const key = box.pendingFocus
    if (key === null) {
      return
    }
    const element = box.items.get(key)
    if (element) {
      box.pendingFocus = null
      element.focus({ preventScroll: true })
    }
  }

  focusSearch() {
    const input = this.box.search
    input?.focus()
    return Boolean(input)
  }

  private cellOf(target: EventTarget | null) {
    if (!(target instanceof Element)) {
      return null
    }
    const element = closest(target, '[role="gridcell"]')
    const key = element ? this.box.keys.get(element) : undefined
    return key === undefined
      ? null
      : (this.getView().model.cells.find((cell) => cell.key === key) ?? null)
  }

  onFocusIn(event: FocusEvent) {
    const cell = this.cellOf(getTarget(event))
    if (!cell) {
      return
    }
    this.ctx.instance.batch(() => {
      if (this.state.highlightedKey !== cell.key) {
        this.ctx.set('highlightedKey', cell.key)
      }
      if (!this.state.cellFocused) {
        this.ctx.set('cellFocused', true)
      }
    })
  }

  onFocusOut(event: FocusEvent) {
    const list = this.box.list
    const next = event.relatedTarget as Node | null
    if (list && next && contains(list, next as Element)) {
      return
    }
    if (this.state.cellFocused) {
      this.ctx.set('cellFocused', false)
    }
  }

  onHover(event: Event) {
    const cell = this.cellOf(getTarget(event))
    const key = cell?.key ?? null
    if (key !== this.state.hoveredKey) {
      this.ctx.set('hoveredKey', key)
    }
  }

  onHoverEnd() {
    if (this.state.hoveredKey !== null) {
      this.ctx.set('hoveredKey', null)
    }
  }

  // -------------------------------------------------------------------------------------------
  // Keys
  // -------------------------------------------------------------------------------------------

  onListKeyDown(event: KeyboardEvent) {
    if (this.inert || event.defaultPrevented) {
      return
    }
    const cell = this.cellOf(getTarget(event))
    if (!cell) {
      return
    }
    if (isEmojiPickerSelectKey(event.key)) {
      event.preventDefault()
      this.select(cell, REASONS.keyboard, event)
      return
    }
    const move = getEmojiPickerKeyMove({
      key: event.key,
      modifiers: event,
      direction: this.direction,
    })
    if (move) {
      event.preventDefault()
      this.moveFrom(cell.index, move, true)
      return
    }
    if (isEmojiPickerPrintableKey(event.key, event) && this.box.search) {
      event.preventDefault()
      this.typeIntoSearch(event.key, event)
    }
  }

  private moveFrom(
    from: number,
    move: Parameters<typeof getEmojiPickerTarget>[0]['move'],
    focus: boolean,
  ) {
    const view = this.getView()
    const viewport = this.box.viewport
    const pageRows =
      viewport && (viewport.clientHeight > 0 || this.state.rowHeight > 0)
        ? Math.max(1, Math.floor(viewport.clientHeight / view.rowHeight) - 1)
        : EMOJI_PICKER_PAGE_ROWS
    const target = getEmojiPickerTarget({ move, from, model: view.model, pageRows })
    if (target === 'search') {
      if (focus) {
        this.focusSearch()
      } else {
        this.ctx.set('highlightedKey', null)
        this.box.bump?.()
      }
      return
    }
    if (target === null) {
      return
    }
    const cell = view.model.cells[target]
    if (cell) {
      this.highlight(cell, focus)
    }
  }

  private typeIntoSearch(text: string, event: Event) {
    const input = this.box.search
    if (!input || this.frozen) {
      return
    }
    const start = input.selectionStart ?? input.value.length
    const end = input.selectionEnd ?? input.value.length
    const next = input.value.slice(0, start) + text + input.value.slice(end)
    input.focus()
    input.value = next
    input.setSelectionRange(start + text.length, start + text.length)
    this.setSearch(next, REASONS.inputChange, event)
  }

  onSearchKeyDown(event: KeyboardEvent) {
    if (this.inert) {
      return
    }
    const input = this.box.search
    const keep = Boolean(this.options.keepSearchFocus)
    const view = this.getView()
    const action = getEmojiPickerSearchKeyAction({
      key: event.key,
      composing: event.isComposing,
      value: input?.value ?? '',
      readOnly: Boolean(this.options.readOnly),
      disabled: this.inert,
    })
    if (action === 'clear') {
      event.preventDefault()
      event.stopPropagation()
      this.clearSearch(REASONS.escapeKey, event)
      return
    }
    if (event.isComposing) {
      return
    }
    const highlighted = view.highlightedCell
    if (keep) {
      if (event.key === 'Enter' && highlighted) {
        event.preventDefault()
        this.select(highlighted, REASONS.keyboard, event)
        return
      }
      const inline = event.key === 'ArrowLeft' || event.key === 'ArrowRight'
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || (inline && highlighted)) {
        event.preventDefault()
        if (!highlighted) {
          if (event.key === 'ArrowDown') {
            const first = view.model.cells[0]
            if (first) {
              this.highlight(first, false)
            }
          }
          return
        }
        const move = getEmojiPickerKeyMove({
          key: event.key,
          modifiers: event,
          direction: this.direction,
        })
        if (move) {
          this.moveFrom(highlighted.index, move, false)
        }
      }
      return
    }
    if (action === 'enter-grid') {
      const first = view.model.cells[0]
      if (first) {
        event.preventDefault()
        this.highlight(first, true)
      }
    }
  }

  onSearchInput(event: Event) {
    const input = event.currentTarget as HTMLInputElement | null
    if (!input || this.frozen) {
      return
    }
    this.setSearch(input.value, REASONS.inputChange, event)
    queueMicrotask(() => {
      if (
        !this.disposed &&
        input.value !== this.state.search &&
        !(event as InputEvent).isComposing
      ) {
        input.value = this.state.search
      }
    })
  }

  setSearch(next: string, reason: EmojiPickerSearchReason, event: Event) {
    if (next === this.state.search) {
      return
    }
    this.change('search', next, { reason, event })
  }

  clearSearch(reason: EmojiPickerSearchReason, event: Event) {
    this.setSearch('', reason, event)
    const input = this.box.search
    if (input && input.value !== this.state.search) {
      input.value = this.state.search
    }
  }

  pressClear(event: Event) {
    if (this.frozen) {
      return
    }
    this.clearSearch(REASONS.clearPress, event)
    this.focusSearch()
  }

  // -------------------------------------------------------------------------------------------
  // Selection and skin tone
  // -------------------------------------------------------------------------------------------

  onItemClick(event: MouseEvent) {
    const cell = this.cellOf(getTarget(event))
    if (cell) {
      this.select(cell, REASONS.itemPress, event)
    }
  }

  onItemMouseDown(event: MouseEvent) {
    if (this.options.keepSearchFocus) {
      event.preventDefault()
    }
  }

  select(cell: EmojiPickerCell, reason: EmojiPickerSelectReason, event: Event) {
    if (this.frozen) {
      return
    }
    const options = this.options
    const details: EmojiPickerSelectEventDetails = createEmojiPickerSelectDetails(
      reason,
      event,
      this.box.items.get(cell.key),
    )
    const payload: EmojiPickerEmoji = getEmojiPickerEmoji(cell, this.state.skinTone)
    options.onEmojiSelect?.(payload, details)
    if (details.isCanceled || !options.selectable) {
      return
    }
    if (cell.value !== this.state.value) {
      this.change('value', cell.value, { reason, event, shared: details })
    }
  }

  setTone(tone: EmojiPickerSkinTone, reason: EmojiPickerSkinToneReason, event: Event) {
    if (this.frozen || tone === this.state.skinTone) {
      return
    }
    this.change('skinTone', tone, { reason, event })
  }

  onToneKeyDown(tone: EmojiPickerSkinTone, event: KeyboardEvent) {
    if (this.frozen) {
      return
    }
    const tones = EMOJI_PICKER_SKIN_TONES
    const from = tones.indexOf(tone)
    const next = getEmojiPickerCategoryTarget({
      key: event.key,
      from,
      count: tones.length,
      direction: this.direction,
    })
    if (event.key === 'Home' || event.key === 'End' || next === null) {
      if (event.key === ' ') {
        event.preventDefault()
        this.setTone(tone, REASONS.keyboard, event)
      }
      if (next === null) {
        return
      }
    }
    const vertical = event.key === 'ArrowDown' || event.key === 'ArrowUp'
    let target = next
    if (vertical) {
      target =
        event.key === 'ArrowDown'
          ? (from + 1) % tones.length
          : (from - 1 + tones.length) % tones.length
    }
    if (target === null) {
      return
    }
    event.preventDefault()
    const nextTone = tones[target]!
    this.setTone(nextTone, REASONS.keyboard, event)
    this.box.tones.get(nextTone)?.focus()
  }

  onCategoryKeyDown(id: string, event: KeyboardEvent) {
    const categories = this.getView().categories
    const from = categories.findIndex((category) => category.id === id)
    const target = getEmojiPickerCategoryTarget({
      key: event.key,
      from,
      count: categories.length,
      direction: this.direction,
    })
    if (target === null) {
      return
    }
    event.preventDefault()
    const next = categories[target]
    if (next) {
      this.box.categories.get(next.id)?.focus()
    }
  }

  setCategoryStop(id: string) {
    this.ctx.set('categoryStop', id)
  }

  private change(key: string, value: unknown, init: object) {
    return (this.ctx.change as (key: string, value: unknown, init: object) => boolean)(
      key,
      value,
      init,
    )
  }

  dispose() {
    this.disposed = true
  }
}

// ---------------------------------------------------------------------------------------------
// The primitive
// ---------------------------------------------------------------------------------------------

const emojiPickerOptions = /* @__PURE__ */ defineOptions({
  data: /* @__PURE__ */ opt.value<EmojiPickerDataSource>({
    doc: 'The emoji: an `EmojiData` object, or a function that returns one or a promise of one. The picker holds no emoji of its own.',
  }),
  columns: /* @__PURE__ */ opt.number({
    default: EMOJI_PICKER_DEFAULT_COLUMNS,
    doc: 'The emoji in each row.',
  }),
  skinTone: /* @__PURE__ */ opt.value<
    EmojiPickerSkinTone,
    typeof REASONS.itemPress | typeof REASONS.keyboard | typeof REASONS.none
  >({
    controlled: true,
    default: 'none',
    reasons: [REASONS.itemPress, REASONS.keyboard, REASONS.none],
    doc: 'The skin tone applied to every emoji that has variants. Use when controlled.',
  }),
  search: /* @__PURE__ */ opt.string({
    controlled: true,
    default: '',
    reasons: [REASONS.inputChange, REASONS.clearPress, REASONS.escapeKey],
    doc: 'The search text. Use when controlled.',
  }),
  onEmojiSelect: /* @__PURE__ */ opt.callback<
    (emoji: EmojiPickerEmoji, eventDetails: EmojiPickerSelectEventDetails) => void
  >({
    doc: 'Event handler called when an emoji is chosen. Cancel the details to stop the `value` change.',
  }),
  selectable: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: "Whether the chosen emoji is the picker's value: turns on `value`, `aria-selected` and the form value.",
  }),
  value: /* @__PURE__ */ opt.value<
    string | null,
    typeof REASONS.itemPress | typeof REASONS.keyboard
  >({
    controlled: true,
    default: null,
    nullDefault: true,
    reasons: [REASONS.itemPress, REASONS.keyboard],
    doc: "The chosen emoji: its glyph, or a custom emoji's `id`. Use when controlled; only with `selectable`.",
  }),
  name: /* @__PURE__ */ opt.string({ doc: 'Identifies the field when a form is submitted.' }),
  form: /* @__PURE__ */ opt.string({ doc: 'The id of the form the hidden input belongs to.' }),
  required: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the user must choose an emoji before submitting a form.',
  }),
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the component should ignore user interaction.',
  }),
  readOnly: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the user should be unable to choose an emoji or change the skin tone.',
  }),
  recent: /* @__PURE__ */ opt.value<readonly string[]>({
    doc: 'The recently chosen emoji, newest first, as `EmojiPickerEmoji.value`. Shown as the first group while there is no search. Keep the list with `addRecent`.',
  }),
  groups: /* @__PURE__ */ opt.value<readonly string[]>({
    doc: 'The ids of the groups to show, in order. All groups of the data by default.',
  }),
  emojiVersion: /* @__PURE__ */ opt.value<number | 'auto'>({
    default: 'auto',
    doc: 'The highest Emoji version shown. `auto` hides what the platform cannot draw once mounted; a number turns the detection off.',
  }),
  filter: /* @__PURE__ */ opt.callback<
    (emoji: EmojiData['emojis'][number], query: string) => boolean
  >({ doc: 'Replaces the search match. Results keep the data order.' }),
  keepSearchFocus: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether focus stays in the search field: it becomes a combobox that points at the highlighted emoji.',
  }),
  virtualized: /* @__PURE__ */ opt.boolean({
    default: true,
    doc: 'Whether only the rows near the scroll position are rendered.',
  }),
  labels: /* @__PURE__ */ opt.value<EmojiPickerLabelsInput | undefined>({
    doc: 'The texts the picker adds.',
  }),
  direction: /* @__PURE__ */ opt.enum(['ltr', 'rtl'] as const, { default: 'ltr', internal: true }),
})

export interface EmojiPickerOptions {
  data?: EmojiPickerDataSource | undefined
  columns?: number | undefined
  onEmojiSelect?:
    | ((emoji: EmojiPickerEmoji, eventDetails: EmojiPickerSelectEventDetails) => void)
    | undefined
  selectable?: boolean | undefined
  name?: string | undefined
  form?: string | undefined
  required?: boolean | undefined
  disabled?: boolean | undefined
  readOnly?: boolean | undefined
  recent?: readonly string[] | undefined
  groups?: readonly string[] | undefined
  emojiVersion?: number | 'auto' | undefined
  filter?: ((emoji: EmojiData['emojis'][number], query: string) => boolean) | undefined
  keepSearchFocus?: boolean | undefined
  virtualized?: boolean | undefined
  labels?: EmojiPickerLabelsInput | undefined
  direction?: 'ltr' | 'rtl' | undefined
}

export interface EmojiPickerApi {
  readonly controller: EmojiPickerController
}

const flag = (value: unknown) => (value ? '' : undefined)
const apiOf = (part: { api: unknown }) => (part.api as EmojiPickerApi).controller
const stateOf = (state: unknown) => state as EmojiPickerStateView
const viewOf = (state: unknown, options: unknown) =>
  getEmojiPickerView(stateOf(state), options as EmojiPickerOptions)
const keyProp = () => /* @__PURE__ */ opt.value<string>({ internal: true })

const STATUS_ATTRS = /* @__PURE__ */ (() => {
  const props = new LiveStatus().getStatusProps()
  return {
    role: String(props.role),
    'aria-live': String(props['aria-live']),
    'aria-atomic': String(props['aria-atomic']),
    style: styleToString(props.style as Record<string, unknown>),
  }
})()

const pxStyle = (entries: Record<string, number | undefined>) => {
  const declarations = Object.entries(entries)
    .filter(([, value]) => value)
    .map(([name, value]) => `${name}:${value}px`)
  return declarations.length ? declarations.join(';') : undefined
}

/**
 * Emoji Picker as a primitive (01 · The primitive): the Root loads the data and holds the state;
 * the Search, the Categories toolbar, the skin tone radio group and the grid (List, Group, Row and
 * Item, which hold the roving tab stop) are its parts, with the Loading, Error and Empty parts, the
 * ActiveEmoji preview and the status region. A renderer reads `getEmojiPickerView` for the groups
 * to render and gives each Group, Row and Item its model object as a prop.
 */
export const emojiPickerPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'emoji-picker',
  options: emojiPickerOptions,
  uses: [
    /* @__PURE__ */ pressable({
      slot: 'searchClear',
      disabled: (_: unknown, options: EmojiPickerOptions) =>
        Boolean(options.disabled || options.readOnly),
      native: () => true,
    }),
    /* @__PURE__ */ pressable({
      slot: 'category',
      disabled: (_: unknown, options: EmojiPickerOptions) => Boolean(options.disabled),
      native: () => true,
    }),
    /* @__PURE__ */ hiddenInput({
      type: 'hidden',
      name: (state: any, options: EmojiPickerOptions) => state.field.name ?? options.name,
      value: (state: any) => state.value ?? '',
    }),
    /* @__PURE__ */ fieldControl({
      input: 'input',
      formReset: true,
      value: (state: any) => state.value,
      disabled: (_: unknown, options: EmojiPickerOptions) => Boolean(options.disabled),
    }),
  ],
  state: (options) => {
    const source = options.data as EmojiPickerDataSource | undefined
    const sync = source && typeof source !== 'function' ? source : null
    const numeric = typeof options.emojiVersion === 'number'
    return {
      data: sync as EmojiData | null,
      status: (sync && numeric ? 'ready' : 'loading') as EmojiPickerLoadStatus,
      support: (numeric
        ? { version: options.emojiVersion as number, flags: true }
        : null) as EmojiPickerSupport | null,
      highlightedKey: null as string | null,
      hoveredKey: null as string | null,
      cellFocused: false,
      categoryStop: null as string | null,
      currentGroup: null as string | null,
      scrollRow: 0,
      viewportRows: 0,
      rowHeight: 0,
      labelHeight: 0,
      revision: 0,
      box: {
        cache: undefined,
        items: new Map(),
        keys: new WeakMap(),
        rows: new Set(),
        labels: new Set(),
        tones: new Map(),
        categories: new Map(),
        viewport: null,
        list: null,
        search: null,
        pendingFocus: null,
        bump: undefined,
      } as EmojiPickerBox,
    }
  },
  api: (context): EmojiPickerApi => {
    const controller = new EmojiPickerController(context as unknown as Ctx)
    const state = context.state as unknown as EmojiPickerStateView
    state.box.bump = () => context.set('revision', (context.state as any).revision + 1)
    context.own(() => controller.dispose())
    return { controller }
  },
  slots: (slot) => ({
    root: slot({
      attrs: {
        'data-loading': (state, options) => flag(viewOf(state, options).status === 'loading'),
        'data-empty': (state, options) => flag(viewOf(state, options).empty),
        'data-searching': (state, options) => flag(viewOf(state, options).searching),
        'data-disabled': (_, options) => flag((options as any).disabled),
        'data-readonly': (_, options) => flag((options as any).readOnly),
        'data-required': (_, options) => flag((options as any).required),
      },
      bind: (el, part) => {
        const controller = apiOf(part)
        const release = controller.attachRoot()
        void el
        return release
      },
      state: (state, options) => {
        const view = viewOf(state, options)
        return {
          loading: view.status === 'loading',
          empty: view.empty,
          searching: view.searching,
          disabled: Boolean((options as any).disabled),
          readOnly: Boolean((options as any).readOnly),
          count: view.count,
        }
      },
    }),
    search: slot({
      props: {
        'aria-label': opt.string({ internal: true }),
        'aria-labelledby': opt.string({ internal: true }),
      },
      attrs: {
        type: 'search',
        autocomplete: 'off',
        autocapitalize: 'off',
        autocorrect: 'off',
        spellcheck: 'false',
        enterkeyhint: 'search',
        value: (state) => stateOf(state).search,
        'aria-label': (state, options, props) =>
          props['aria-labelledby'] != null
            ? undefined
            : (props['aria-label'] ?? viewOf(state, options).labels.search),
        'aria-labelledby': (_, __, props) => props['aria-labelledby'],
        role: (_, options) => ((options as any).keepSearchFocus ? 'combobox' : undefined),
        'aria-haspopup': (_, options) => ((options as any).keepSearchFocus ? 'grid' : undefined),
        'aria-expanded': (_, options) => ((options as any).keepSearchFocus ? 'true' : undefined),
        'aria-autocomplete': (_, options) =>
          (options as any).keepSearchFocus ? 'list' : undefined,
        'aria-activedescendant': (state, options) => {
          if (!(options as any).keepSearchFocus) return undefined
          void stateOf(state).revision
          const cell = viewOf(state, options).highlightedCell
          return cell ? stateOf(state).box.items.get(cell.key)?.id || undefined : undefined
        },
        disabled: (_, options) => flag((options as any).disabled),
        readonly: (_, options) => flag((options as any).readOnly),
        'data-disabled': (_, options) => flag((options as any).disabled),
      },
      on: {
        keydown: (event, part) => apiOf(part).onSearchKeyDown(event),
        input: (event, part) => apiOf(part).onSearchInput(event),
        change: () => {},
      },
      bind: (el, part) => apiOf(part).attachSearch(el as HTMLInputElement),
      state: (state, options) => ({
        searching: viewOf(state, options).searching,
        disabled: Boolean((options as any).disabled),
      }),
    }),
    searchClear: slot({
      props: { 'aria-label': opt.string({ internal: true }) },
      attrs: {
        tabindex: '-1',
        'aria-label': (state, options, props) =>
          props['aria-label'] ?? viewOf(state, options).labels.clear,
        'data-disabled': (_, options) => flag((options as any).disabled),
      },
      present: (state) => stateOf(state).search !== '',
      press: ({ api, el: _el }, event) => (api as EmojiPickerApi).controller.pressClear(event),
      state: (state, options) => ({
        disabled: Boolean((options as any).disabled || (options as any).readOnly),
        searching: viewOf(state, options).searching,
      }),
    }),
    categories: slot({
      props: {
        'aria-label': opt.string({ internal: true }),
        'aria-labelledby': opt.string({ internal: true }),
      },
      attrs: {
        role: 'toolbar',
        'aria-label': (state, options, props) =>
          props['aria-labelledby'] != null
            ? undefined
            : (props['aria-label'] ?? viewOf(state, options).labels.categories),
        'aria-labelledby': (_, __, props) => props['aria-labelledby'],
        'aria-orientation': 'horizontal',
        'data-disabled': (_, options) => flag((options as any).disabled),
      },
    }),
    category: slot({
      props: {
        key: keyProp(),
        value: opt.string({ doc: 'The id of the group the button scrolls to.' }),
        'aria-label': opt.string({ internal: true }),
      },
      attrs: {
        'aria-label': (state, options, props) =>
          props['aria-label'] ??
          viewOf(state, options).categories.find((category) => category.id === props.value)?.label,
        'aria-current': (state, options, props) =>
          viewOf(state, options).currentGroup === props.value ? 'true' : undefined,
        'data-current': (state, options, props) =>
          flag(viewOf(state, options).currentGroup === props.value),
        'data-value': (_, __, props) => props.value,
        tabindex: (state, options, props) => {
          const view = viewOf(state, options)
          const stop = stateOf(state).categoryStop ?? view.categories[0]?.id
          return stop === props.value ? '0' : '-1'
        },
      },
      on: {
        keydown: (event, part) =>
          apiOf(part).onCategoryKeyDown(String((part.props as { value?: string }).value), event),
        focus: (_, part) => {
          const value = (part.props as { value?: string }).value
          const state = stateOf(part.state)
          if (value !== undefined && state.categoryStop !== value) {
            apiOf(part).setCategoryStop(value)
          }
        },
      },
      press: ({ api, props }) => {
        const value = (props as { value?: string }).value
        if (value !== undefined) (api as EmojiPickerApi).controller.jumpToGroup(value)
      },
      bind: (el, part) => {
        const value = (part.props as { value?: string }).value
        return value === undefined
          ? undefined
          : apiOf(part).attachCategory(value, el as HTMLElement)
      },
      state: (state, options, props) => ({
        current: viewOf(state, options).currentGroup === props.value,
        disabled: Boolean((options as any).disabled),
      }),
    }),
    viewport: slot({
      attrs: {
        style: (state, options) => {
          const rowHeight = stateOf(state).rowHeight
          void options
          return rowHeight ? `--emoji-picker-row-height:${rowHeight}px` : undefined
        },
        'data-loading': (state, options) => flag(viewOf(state, options).status === 'loading'),
      },
      bind: (el, part) => apiOf(part).attachViewport(el as HTMLElement),
    }),
    loading: slot({
      present: (state, options) => viewOf(state, options).status === 'loading',
      instant: true,
    }),
    error: slot({
      present: (state, options) => viewOf(state, options).status === 'error',
      instant: true,
    }),
    empty: slot({
      present: (state, options) => viewOf(state, options).empty,
      instant: true,
    }),
    list: slot({
      props: {
        'aria-label': opt.string({ internal: true }),
        'aria-labelledby': opt.string({ internal: true }),
      },
      attrs: {
        role: 'grid',
        'aria-rowcount': (state, options) => {
          const view = viewOf(state, options)
          return view.status === 'ready' ? String(view.model.rows.length) : undefined
        },
        'aria-colcount': (state, options) => {
          const view = viewOf(state, options)
          return view.status === 'ready' ? String(view.model.columns) : undefined
        },
        'aria-label': (state, options, props) =>
          props['aria-labelledby'] != null
            ? undefined
            : (props['aria-label'] ?? viewOf(state, options).labels.emoji),
        'aria-labelledby': (_, __, props) => props['aria-labelledby'],
        'aria-disabled': (_, options) => ((options as any).disabled ? 'true' : undefined),
        style: (state, options) => {
          const { window } = viewOf(state, options)
          const padding = pxStyle({
            'padding-block-start': window.before,
            'padding-block-end': window.after,
          })
          // A renderer that patches the rows in steps lays out a shorter list in between, and the
          // browser clamps a scrollTop set just before to that height.
          return window.total
            ? `box-sizing:border-box;min-height:${window.total}px${padding ? `;${padding}` : ''}`
            : padding
        },
        'data-empty': (state, options) => flag(viewOf(state, options).empty),
      },
      on: {
        keydown: (event, part) => apiOf(part).onListKeyDown(event),
        focusin: (event, part) => apiOf(part).onFocusIn(event),
        focusout: (event, part) => apiOf(part).onFocusOut(event),
        mouseover: (event, part) => apiOf(part).onHover(event),
        mouseleave: (_, part) => apiOf(part).onHoverEnd(),
      },
      bind: (el, part) => apiOf(part).attachList(el as HTMLElement),
    }),
    group: slot({
      props: {
        key: keyProp(),
        group: opt.value<{ id: string; label: string }>({
          internal: true,
          doc: 'The group to render, from the List children function.',
        }),
      },
      attrs: {
        role: 'rowgroup',
        'aria-label': (_, __, props) => props.group?.label,
        'data-group': (_, __, props) => props.group?.id,
      },
    }),
    groupLabel: slot({
      props: {
        key: keyProp(),
        group: opt.value<{ id: string; label: string }>({
          internal: true,
          doc: 'The group the label names.',
        }),
      },
      attrs: {
        'aria-hidden': 'true',
        'data-group': (_, __, props) => props.group?.id,
      },
      bind: (el, part) =>
        apiOf(part).attachMeasured(stateOf(part.state).box.labels, el as HTMLElement),
    }),
    row: slot({
      props: {
        key: keyProp(),
        row: opt.value<{ index: number; before?: number; after?: number }>({
          internal: true,
          doc: 'The row to render, from the List children function.',
        }),
      },
      attrs: {
        role: 'row',
        'aria-rowindex': (_, __, props) => (props.row ? String(props.row.index + 1) : undefined),
        style: (_, __, props) =>
          pxStyle({
            'margin-block-start': props.row?.before,
            'margin-block-end': props.row?.after,
          }),
      },
      bind: (el, part) =>
        apiOf(part).attachMeasured(stateOf(part.state).box.rows, el as HTMLElement),
    }),
    item: slot({
      props: {
        key: keyProp(),
        cell: opt.value<EmojiPickerCell>({
          internal: true,
          doc: 'The cell to render, from the List children function.',
        }),
      },
      attrs: {
        id: (_, __, props) => `base-ui-${String(props.key)}`,
        role: 'gridcell',
        'aria-label': (_, __, props) => props.cell?.name,
        'aria-colindex': (_, __, props) =>
          props.cell ? String(props.cell.columnIndex + 1) : undefined,
        'aria-selected': (state, options, props) =>
          (options as any).selectable
            ? String(props.cell?.value !== undefined && stateOf(state).value === props.cell.value)
            : undefined,
        'aria-disabled': (_, options) => ((options as any).disabled ? 'true' : undefined),
        lang: (state) => stateOf(state).data?.locale,
        tabindex: (state, options, props) => {
          if ((options as any).keepSearchFocus) return '-1'
          return viewOf(state, options).tabStopKey === props.cell?.key ? '0' : '-1'
        },
        'data-highlighted': (state, options, props) =>
          flag(viewOf(state, options).highlightedCell?.key === props.cell?.key),
        'data-selected': (state, options, props) =>
          flag(
            (options as any).selectable &&
              props.cell?.value !== undefined &&
              stateOf(state).value === props.cell.value,
          ),
        'data-custom': (_, __, props) => flag(props.cell?.custom),
        'data-disabled': (_, options) => flag((options as any).disabled),
      },
      on: {
        click: (event, part) => apiOf(part).onItemClick(event),
        mousedown: (event, part) => apiOf(part).onItemMouseDown(event),
      },
      bind: (el, part) => {
        const cell = (part.props as { cell?: EmojiPickerCell }).cell
        const controller = apiOf(part)
        let key = cell?.key
        let release = key === undefined ? undefined : controller.attachItem(key, el as HTMLElement)
        const stop = part.watchProps?.(() => {
          const next = (part.props as { cell?: EmojiPickerCell }).cell?.key
          if (next !== key) {
            release?.()
            key = next
            release =
              next === undefined ? undefined : controller.attachItem(next, el as HTMLElement)
          }
        })
        return () => {
          stop?.()
          release?.()
        }
      },
      state: (state, options, props) => ({
        highlighted: viewOf(state, options).highlightedCell?.key === props.cell?.key,
        selected:
          Boolean((options as any).selectable) &&
          props.cell?.value !== undefined &&
          stateOf(state).value === props.cell.value,
        custom: Boolean(props.cell?.custom),
        disabled: Boolean((options as any).disabled),
      }),
    }),
    activeEmoji: slot({
      attrs: {
        'aria-hidden': 'true',
        'data-active': (state, options) => flag(viewOf(state, options).activeCell),
      },
      state: (state, options) => {
        const cell = viewOf(state, options).activeCell
        return {
          active: Boolean(cell),
          emoji: cell?.emoji ?? '',
          name: cell?.name ?? '',
          value: cell?.value ?? '',
          custom: Boolean(cell?.custom),
          src: cell?.entry.src ?? null,
        }
      },
    }),
    skinTone: slot({
      props: {
        'aria-label': opt.string({ internal: true }),
        'aria-labelledby': opt.string({ internal: true }),
      },
      attrs: {
        role: 'radiogroup',
        'aria-label': (state, options, props) =>
          props['aria-labelledby'] != null
            ? undefined
            : (props['aria-label'] ?? viewOf(state, options).labels.skinTone),
        'aria-labelledby': (_, __, props) => props['aria-labelledby'],
        'aria-disabled': (_, options) => ((options as any).disabled ? 'true' : undefined),
        'aria-readonly': (_, options) => ((options as any).readOnly ? 'true' : undefined),
        'data-disabled': (_, options) => flag((options as any).disabled),
      },
    }),
    skinToneItem: slot({
      props: {
        key: keyProp(),
        value: opt.enum(EMOJI_PICKER_SKIN_TONES, {
          default: 'none',
          doc: 'The skin tone the radio chooses.',
        }),
        'aria-label': opt.string({ internal: true }),
      },
      attrs: {
        role: 'radio',
        type: 'button',
        'aria-checked': (state, _, props) => String(stateOf(state).skinTone === props.value),
        'aria-label': (state, options, props) =>
          props['aria-label'] ??
          viewOf(state, options).labels.skinTones[props.value as EmojiPickerSkinTone],
        'aria-disabled': (_, options) => ((options as any).disabled ? 'true' : undefined),
        tabindex: (state, _, props) => (stateOf(state).skinTone === props.value ? '0' : '-1'),
        'data-checked': (state, _, props) => flag(stateOf(state).skinTone === props.value),
        'data-tone': (_, __, props) => props.value,
        'data-disabled': (_, options) => flag((options as any).disabled),
      },
      on: {
        click: (event, part) =>
          apiOf(part).setTone(
            (part.props as { value: EmojiPickerSkinTone }).value,
            REASONS.itemPress,
            event,
          ),
        keydown: (event, part) =>
          apiOf(part).onToneKeyDown((part.props as { value: EmojiPickerSkinTone }).value, event),
      },
      bind: (el, part) =>
        apiOf(part).attachTone(
          (part.props as { value: EmojiPickerSkinTone }).value,
          el as HTMLElement,
        ),
      state: (state, options, props) => ({
        checked: stateOf(state).skinTone === props.value,
        disabled: Boolean((options as any).disabled),
        tone: props.value as EmojiPickerSkinTone,
      }),
    }),
    status: slot({
      attrs: STATUS_ATTRS,
      bind: (el, part) => {
        const controller = apiOf(part)
        controller.setStatusElement(el as HTMLElement)
        return () => controller.setStatusElement(null)
      },
    }),
    input: slot({
      present: (_, options) => Boolean((options as any).selectable),
      attrs: {
        form: (_, options) => (options as any).form,
        disabled: (_, options) => flag((options as any).disabled),
        readonly: '',
      },
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const emojiPickerTags = {
  root: 'div',
  search: 'input',
  searchClear: 'button',
  categories: 'div',
  category: 'button',
  viewport: 'div',
  loading: 'div',
  error: 'div',
  empty: 'div',
  list: 'div',
  group: 'div',
  groupLabel: 'div',
  row: 'div',
  item: 'div',
  activeEmoji: 'div',
  skinTone: 'div',
  skinToneItem: 'button',
  status: 'div',
} as const

export const emojiPickerSamples = {
  skinTone: [undefined, 'medium'],
  search: [undefined, 'smile'],
  value: [undefined, '🍕'],
}

const treeData: EmojiData = {
  locale: 'en',
  version: 15,
  groups: [
    { id: 'smileys', label: 'Smileys' },
    { id: 'food', label: 'Food' },
  ],
  emojis: [
    { emoji: '😀', name: 'grinning face', tags: ['smile'], group: 'smileys', version: 1 },
    { emoji: '😂', name: 'face with tears of joy', tags: ['laugh'], group: 'smileys', version: 1 },
    {
      emoji: '👋',
      name: 'waving hand',
      tags: ['hello'],
      group: 'smileys',
      version: 1,
      skins: { dark: '👋🏿' },
    },
    { emoji: '🍕', name: 'pizza', tags: ['cheese'], group: 'food', version: 1 },
  ],
}

export const emojiPickerTree: PartTree = {
  component: 'EmojiPicker',
  root: {
    part: 'Root',
    props: { data: treeData, columns: 3, emojiVersion: 15, virtualized: false },
    options: true,
    children: [
      { part: 'Search' },
      { part: 'SearchClear', children: ['Clear'] },
      {
        part: 'Categories',
        children: [{ part: 'Category', props: { value: 'smileys' }, children: ['Smileys'] }],
      },
      {
        part: 'Viewport',
        children: [
          { part: 'Loading', children: ['Loading'] },
          { part: 'Error', children: ['Failed'] },
          { part: 'Empty', children: ['No emoji'] },
          { part: 'List' },
        ],
      },
      { part: 'ActiveEmoji' },
      { part: 'SkinTone', children: [{ part: 'SkinToneItem', props: { value: 'dark' } }] },
    ],
  },
}
