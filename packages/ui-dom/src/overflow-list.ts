import type { PartTree } from '@hamur/ui-core/primitive/index'
import {
  OVERFLOW_LIST_HIDDEN_OVERRIDDEN_WARNING,
  OVERFLOW_LIST_MAX_PASSES,
  OVERFLOW_LIST_NOT_FLEX_WARNING,
  OVERFLOW_LIST_NO_INDICATOR_WARNING,
  OVERFLOW_LIST_PINNED_FIT_WARNING,
  OVERFLOW_LIST_ROOT_SIZE_WARNING,
  OVERFLOW_LIST_SQUEEZED_ITEM_WARNING,
  createChangeEventDetails,
  formatOverflowListLabel,
  getOverflowListCapLayout,
  getOverflowListLayout,
  getOverflowListServerLayout,
} from '@hamur/ui-core'
import type {
  OverflowListActions,
  OverflowListChangeEventDetails,
  OverflowListChangeReason,
  OverflowListCollapseFrom,
  OverflowListHiddenItem,
  OverflowListLabels,
  OverflowListOrientation,
  Props,
} from '@hamur/ui-core'
import { defineOptions, definePrimitive, opt } from '@hamur/ui-core/primitive/index'
import type { Context, ResolvedOptions } from '@hamur/ui-core/primitive/index'
import { ownerDocument } from '@hamur/ui-utils/owner'
import { activeElement, contains } from '@hamur/ui-utils/shadowDom'
import { warn } from '@hamur/ui-utils/warn'
import { tabbable } from './popups/tabbable'
import { Frame } from './popups/timeout'
import {
  OVERFLOW_LIST_INDICATOR_MARKER,
  OVERFLOW_LIST_ITEM_MARKER,
} from './overflow-list-prehydration'

export interface OverflowListControllerParams {
  orientation: OverflowListOrientation
  collapseFrom: OverflowListCollapseFrom
  maxVisibleItems: number | undefined
  labels: Partial<OverflowListLabels> | undefined
  onHiddenItemsChange:
    | ((
        hiddenItems: OverflowListHiddenItem[],
        eventDetails: OverflowListChangeEventDetails,
      ) => void)
    | undefined
}

export interface OverflowListItemParams {
  value: string | undefined
  pinned: boolean
  priority: number
}

export interface OverflowListIndicatorParams {
  alwaysVisible: boolean
}

export interface OverflowListSnapshot {
  version: number
  hiddenItems: readonly OverflowListHiddenItem[]
  hiddenCount: number
  indicatorHidden: boolean
  overflowing: boolean
  /** The keys of the hidden Items. */
  hidden: ReadonlySet<object>
  /** Whether a layout was committed after mount; before it, parts render the render-order layout. */
  committed: boolean
}

interface ItemRecord {
  key: object
  element: HTMLElement
  params: OverflowListItemParams
}

interface IndicatorRecord {
  element: HTMLElement
  params: OverflowListIndicatorParams
}

interface RenderEntry {
  params: OverflowListItemParams
  hidden: boolean
}

interface Size {
  width: number
  height: number
}

const SIZE_EPSILON = 0.01

const FLEX_OR_GRID = ['flex', 'inline-flex', 'grid', 'inline-grid']

function byDocumentOrder(a: ItemRecord, b: ItemRecord) {
  if (a.element === b.element) {
    return 0
  }
  return a.element.compareDocumentPosition(b.element) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1
}

function px(value: string) {
  return parseFloat(value) || 0
}

function rectOf(element: Element): Size {
  const rect = element.getBoundingClientRect()
  return { width: rect.width, height: rect.height }
}

function sameSize(a: Size | undefined, b: Size) {
  return (
    a != null &&
    Math.abs(a.width - b.width) < SIZE_EPSILON &&
    Math.abs(a.height - b.height) < SIZE_EPSILON
  )
}

function axisSize(element: Element, vertical: boolean) {
  const rect = element.getBoundingClientRect()
  return vertical ? rect.height : rect.width
}

/** Row 14: the border box on the axis plus the margins on the axis. */
function outerSize(element: HTMLElement, vertical: boolean) {
  const rect = element.getBoundingClientRect()
  const style = getComputedStyle(element)
  return vertical
    ? rect.height + px(style.marginTop) + px(style.marginBottom)
    : rect.width + px(style.marginLeft) + px(style.marginRight)
}

/** Row 14: the content box on the axis. */
function contentSize(root: HTMLElement, style: CSSStyleDeclaration, vertical: boolean) {
  return vertical
    ? root.clientHeight - px(style.paddingTop) - px(style.paddingBottom)
    : root.clientWidth - px(style.paddingLeft) - px(style.paddingRight)
}

function sameHiddenItems(
  a: readonly OverflowListHiddenItem[],
  b: readonly OverflowListHiddenItem[],
) {
  return (
    a.length === b.length &&
    a.every((entry, index) => entry.index === b[index].index && entry.value === b[index].value)
  )
}

const hiddenKey = (hidden: readonly boolean[]) =>
  hidden.map((value) => (value ? '1' : '0')).join('')

const countHidden = (key: string) => key.split('').filter((digit) => digit === '1').length

/**
 * Owns an Overflow List's behaviour (`docs/design/log/overflow-list.md`, decision 76): the
 * measuring pass that unhides, measures and writes `hidden` in one callback, the observers and the
 * font listener, convergence, focus before an Item hides, the kept Indicator and the development
 * warnings. An adapter registers the Items and the Indicator, renders them from the snapshot (or,
 * before the first commit, from the render order) and calls `afterRender()` after each render of
 * the Root. No adapter measures or decides what hides.
 */
export class OverflowListController {
  private readonly listeners = new Set<() => void>()
  private readonly items = new Map<object, ItemRecord>()
  private readonly renderEntries = new Map<object, RenderEntry>()
  private readonly sizes = new WeakMap<Element, Size>()
  private readonly observed = new Set<Element>()
  private readonly deferredObservations = new Set<Element>()
  private readonly warned = new Set<string>()
  private readonly passFrame = new Frame()
  private readonly loopFrame = new Frame()
  private readonly deferFrame = new Frame()
  private indicator: IndicatorRecord | null = null
  private root: HTMLElement | null = null
  private mounted = false
  private observer: ResizeObserver | null = null
  private fontsTarget: EventTarget | null = null
  private ordered: ItemRecord[] | null = null
  private orderKey = ''
  private paramsKey = ''
  private scheduled: OverflowListChangeReason | null = null
  private deferredReason: OverflowListChangeReason | null = null
  private passes = 0
  private inObserverLoop = false
  private history: string[] = []
  private inputsKey = ''
  private frozen = false
  private lastIndicatorSize: number | null = null
  private snapshot: OverflowListSnapshot = {
    version: 0,
    hiddenItems: [],
    hiddenCount: 0,
    indicatorHidden: true,
    overflowing: false,
    hidden: new Set(),
    committed: false,
  }

  constructor(private readonly getParams: () => OverflowListControllerParams) {}

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  getSnapshot = (): OverflowListSnapshot => this.snapshot

  // -------------------------------------------------------------------------------------------
  // Rendering

  /**
   * Whether the Item `key` renders hidden. Before the first commit (the server render and the
   * hydration that must match it), each Item applies the cap to the Items rendered so far.
   */
  getItemHidden(key: object, params: OverflowListItemParams) {
    if (this.snapshot.committed) {
      return this.snapshot.hidden.has(key)
    }
    const known = this.renderEntries.get(key)
    if (known) {
      return known.hidden
    }
    const { collapseFrom, maxVisibleItems } = this.getParams()
    const items = [...Array.from(this.renderEntries.values(), (entry) => entry.params), params]
    const { hidden } = getOverflowListServerLayout({ items, collapseFrom, maxVisibleItems })
    const entry = { params, hidden: hidden[hidden.length - 1] }
    this.renderEntries.set(key, entry)
    return entry.hidden
  }

  getIndicatorState(params: OverflowListIndicatorParams) {
    let hiddenCount: number
    let hidden: boolean
    if (this.snapshot.committed) {
      hiddenCount = this.snapshot.hiddenCount
      hidden = this.snapshot.indicatorHidden
    } else {
      hiddenCount = this.getRenderHiddenItems().length
      hidden = hiddenCount === 0 && !params.alwaysVisible
    }
    return {
      hidden,
      hiddenCount,
      label: formatOverflowListLabel(this.getParams().labels, hiddenCount),
    }
  }

  getHiddenItems(): readonly OverflowListHiddenItem[] {
    return this.snapshot.committed ? this.snapshot.hiddenItems : this.getRenderHiddenItems()
  }

  private getRenderHiddenItems() {
    const hiddenItems: OverflowListHiddenItem[] = []
    let index = 0
    this.renderEntries.forEach((entry) => {
      if (entry.hidden) {
        hiddenItems.push({ value: entry.params.value, index })
      }
      index += 1
    })
    return hiddenItems
  }

  getRootProps(): Props {
    return {}
  }

  getItemProps(key: object, params: OverflowListItemParams): Props {
    return { hidden: this.getItemHidden(key, params) || undefined }
  }

  getIndicatorProps(params: OverflowListIndicatorParams): Props {
    return { hidden: this.getIndicatorState(params).hidden || undefined }
  }

  // -------------------------------------------------------------------------------------------
  // Lifecycle

  /** Registers the Root, runs the first pass and starts the observers. */
  mount(root: HTMLElement | null) {
    this.root = root
    this.mounted = true
    this.paramsKey = this.getParamsKey()
    this.orderKey = this.getOrderKey()
    this.resetConvergence()
    this.measureNow('initial')
    this.connect()
  }

  /** Disconnects the observers and the font listener and cancels every frame. */
  dispose() {
    this.mounted = false
    this.observer?.disconnect()
    this.observer = null
    this.observed.clear()
    this.deferredObservations.clear()
    this.fontsTarget?.removeEventListener('loadingdone', this.onFontsLoaded)
    this.fontsTarget = null
    this.passFrame.cancel()
    this.loopFrame.cancel()
    this.deferFrame.cancel()
    this.passes = 0
    this.inObserverLoop = false
    this.scheduled = null
    this.deferredReason = null
  }

  /** Measures again (`actionsRef.current.measure()`, row 36). */
  measure(reason: OverflowListChangeReason = 'none') {
    if (!this.mounted) {
      return
    }
    this.resetConvergence()
    this.requestPass(reason)
  }

  /**
   * Called after each render of the Root: Items reordered or a prop of row 17 changed measure
   * again in a microtask.
   */
  afterRender() {
    if (!this.mounted) {
      return
    }
    const paramsKey = this.getParamsKey()
    const orderKey = this.getOrderKey()
    if (paramsKey !== this.paramsKey || orderKey !== this.orderKey) {
      this.paramsKey = paramsKey
      this.orderKey = orderKey
      this.schedule()
    }
  }

  private getParamsKey() {
    const { orientation, collapseFrom, maxVisibleItems } = this.getParams()
    return `${orientation}|${collapseFrom}|${maxVisibleItems}`
  }

  private getOrderKey() {
    this.ordered = null
    return this.getOrdered()
      .map((record) => this.keyIndex(record.key))
      .join(',')
  }

  private readonly keyIds = new WeakMap<object, number>()

  private nextKeyId = 0

  private keyIndex(key: object) {
    let id = this.keyIds.get(key)
    if (id === undefined) {
      id = this.nextKeyId
      this.nextKeyId += 1
      this.keyIds.set(key, id)
    }
    return id
  }

  // -------------------------------------------------------------------------------------------
  // Registration

  registerItem(key: object, element: HTMLElement, params: OverflowListItemParams) {
    const record: ItemRecord = { key, element, params: { ...params } }
    this.items.set(key, record)
    this.ordered = null
    if (this.mounted) {
      if (!element.hasAttribute('hidden')) {
        this.observe(element)
      }
      this.orderKey = this.getOrderKey()
      this.schedule()
    }
    return () => {
      if (this.items.get(key) === record) {
        this.items.delete(key)
        this.ordered = null
      }
      this.unobserve(element)
      if (this.mounted) {
        this.orderKey = this.getOrderKey()
        this.schedule()
      }
    }
  }

  /** An Item's props changed (row 17). */
  syncItem(key: object, params: OverflowListItemParams) {
    const record = this.items.get(key)
    if (!record) {
      return
    }
    const previous = record.params
    if (
      previous.value === params.value &&
      previous.pinned === params.pinned &&
      previous.priority === params.priority
    ) {
      return
    }
    record.params = { ...params }
    this.schedule()
  }

  registerIndicator(element: HTMLElement, params: OverflowListIndicatorParams) {
    const record: IndicatorRecord = { element, params: { ...params } }
    this.indicator = record
    if (this.mounted) {
      this.observe(element)
      this.schedule()
    }
    return () => {
      if (this.indicator === record) {
        this.indicator = null
      }
      this.unobserve(element)
      if (this.mounted) {
        this.schedule()
      }
    }
  }

  syncIndicator(params: OverflowListIndicatorParams) {
    const record = this.indicator
    if (!record || record.params.alwaysVisible === params.alwaysVisible) {
      return
    }
    record.params = { ...params }
    this.schedule()
  }

  private getOrdered() {
    if (!this.ordered) {
      const ordered = Array.from(this.items.values()).filter((record) => record.element.isConnected)
      ordered.sort(byDocumentOrder)
      this.ordered = ordered
    }
    return this.ordered
  }

  // -------------------------------------------------------------------------------------------
  // Observers (row 17)

  private connect() {
    const root = this.root
    if (!root) {
      return
    }
    if (typeof ResizeObserver !== 'undefined') {
      this.observer = new ResizeObserver(this.onResize)
      this.observe(root)
      this.getOrdered().forEach((record) => {
        if (!record.element.hasAttribute('hidden')) {
          this.observe(record.element)
        }
      })
      if (this.indicator) {
        this.observe(this.indicator.element)
      }
    }
    const fonts = (ownerDocument(root) as Document & { fonts?: EventTarget }).fonts
    if (fonts && typeof fonts.addEventListener === 'function') {
      fonts.addEventListener('loadingdone', this.onFontsLoaded)
      this.fontsTarget = fonts
    }
  }

  private observe(element: Element) {
    if (!this.observer || this.observed.has(element)) {
      return
    }
    // Observed inside the observer's loop, an element would be reported at a depth the loop has
    // passed, which the browser reports as an error; the next frame observes it instead.
    if (this.inObserverLoop) {
      this.deferredObservations.add(element)
      return
    }
    this.observer.observe(element, element === this.root ? { box: 'border-box' } : undefined)
    this.observed.add(element)
  }

  private unobserve(element: Element) {
    this.deferredObservations.delete(element)
    if (this.observed.delete(element)) {
      this.observer?.unobserve(element)
    }
  }

  private enterObserverLoop() {
    if (this.inObserverLoop) {
      return
    }
    this.inObserverLoop = true
    this.loopFrame.request(() => {
      this.inObserverLoop = false
      const elements = Array.from(this.deferredObservations)
      this.deferredObservations.clear()
      elements.forEach((element) => {
        if (element === this.root || (element.isConnected && !element.hasAttribute('hidden'))) {
          this.observe(element)
        }
      })
    })
  }

  private onResize = (entries: ResizeObserverEntry[]) => {
    if (!this.mounted) {
      return
    }
    this.enterObserverLoop()
    let layoutChanged = false
    let indicatorChanged = false
    for (const entry of entries) {
      const target = entry.target
      const size = rectOf(target)
      if (sameSize(this.sizes.get(target), size)) {
        continue
      }
      if (target === this.indicator?.element) {
        indicatorChanged = true
      } else {
        layoutChanged = true
      }
    }
    if (layoutChanged) {
      this.frozen = false
    }
    if (layoutChanged || indicatorChanged) {
      this.requestPass('container-resize')
    }
  }

  private onFontsLoaded = () => {
    this.measure('none')
  }

  private schedule() {
    if (this.scheduled) {
      return
    }
    this.scheduled = 'none'
    queueMicrotask(() => {
      const reason = this.scheduled
      this.scheduled = null
      if (reason && this.mounted) {
        this.measure(reason)
      }
    })
  }

  // -------------------------------------------------------------------------------------------
  // The measuring pass (rows 13 to 16)

  private resetConvergence() {
    this.frozen = false
    this.history = []
  }

  private requestPass(reason: OverflowListChangeReason) {
    if (!this.mounted || this.frozen) {
      return
    }
    if (this.passes >= OVERFLOW_LIST_MAX_PASSES) {
      this.deferredReason ??= reason
      this.deferFrame.request(() => {
        const deferred = this.deferredReason ?? reason
        this.deferredReason = null
        this.requestPass(deferred)
      })
      return
    }
    this.measureNow(reason)
  }

  private countPass() {
    this.passes += 1
    if (this.passes === 1) {
      this.passFrame.request(() => {
        this.passes = 0
      })
    }
  }

  private measureNow(reason: OverflowListChangeReason) {
    const root = this.root
    if (!root || !root.isConnected) {
      return
    }
    const records = this.getOrdered()
    const params = this.getParams()
    const vertical = params.orientation === 'vertical'
    const rootStyle = getComputedStyle(root)

    if (!(contentSize(root, rootStyle, vertical) > 0)) {
      // Row 17: a Root with no size keeps its state; the first state is the cap with priority.
      if (!this.snapshot.committed) {
        this.commitCapLayout(records, reason)
      }
      return
    }

    this.countPass()
    const rootBefore = axisSize(root, vertical)
    const indicator = this.indicator

    records.forEach((record) => {
      if (record.element.hasAttribute('hidden')) {
        record.element.removeAttribute('hidden')
      }
    })
    if (indicator?.element.hasAttribute('hidden')) {
      indicator.element.removeAttribute('hidden')
    }

    const available = contentSize(root, rootStyle, vertical)
    const gap = px(vertical ? rootStyle.rowGap : rootStyle.columnGap)
    const items = records.map((record) => ({
      size: outerSize(record.element, vertical),
      pinned: record.params.pinned,
      priority: record.params.priority,
    }))
    const indicatorSize = indicator ? outerSize(indicator.element, vertical) : null
    const alwaysVisible = indicator?.params.alwaysVisible ?? false
    const layout = getOverflowListLayout({
      available,
      gap,
      items,
      indicatorSize,
      alwaysVisible,
      collapseFrom: params.collapseFrom,
      maxVisibleItems: params.maxVisibleItems,
    })

    const hidden = this.converge(layout.hidden, available, gap, items)
    const anyHidden = hidden.some(Boolean)
    let indicatorVisible = anyHidden || alwaysVisible
    if (indicator && !indicatorVisible && this.isIndicatorHeld(indicator.element)) {
      // Row 29: the trigger keeps focus and its open popup.
      indicatorVisible = true
    }

    this.moveFocusOut(records, hidden, indicator, indicatorVisible)

    records.forEach((record, index) => {
      if (hidden[index]) {
        record.element.setAttribute('hidden', '')
      }
    })
    if (indicator && !indicatorVisible) {
      indicator.element.setAttribute('hidden', '')
    }

    this.checkPass(root, rootStyle, rootBefore, records, hidden, vertical, layout.fits)
    this.recordSizes(root, records, hidden, indicator, indicatorVisible)
    this.lastIndicatorSize =
      indicator && indicatorVisible ? outerSize(indicator.element, vertical) : null

    const changed = this.commit(records, hidden, !indicatorVisible, reason)
    this.syncObservations(records, hidden, indicator, changed)
    if (changed) {
      queueMicrotask(() => this.checkIndicatorSize(reason))
    }
  }

  /**
   * Row 16: a set equal to the one two passes earlier, with nothing but the Indicator changed in
   * between, is an oscillation; the set with more hidden Items stays until the layout changes.
   */
  private converge(
    hidden: boolean[],
    available: number,
    gap: number,
    items: ReadonlyArray<{ size: number; pinned: boolean; priority: number }>,
  ) {
    const inputsKey = `${available}|${gap}|${items
      .map((item) => `${item.size}:${item.pinned}:${item.priority}`)
      .join(',')}`
    if (inputsKey !== this.inputsKey) {
      this.inputsKey = inputsKey
      this.history = []
    }
    const key = hiddenKey(hidden)
    const history = this.history
    let chosen = key
    if (
      history.length >= 2 &&
      key === history[history.length - 2] &&
      key !== history[history.length - 1]
    ) {
      const last = history[history.length - 1]
      if (countHidden(last) > countHidden(key)) {
        chosen = last
      }
      this.frozen = true
    }
    history.push(chosen)
    if (history.length > 3) {
      history.shift()
    }
    return chosen === key ? hidden : chosen.split('').map((digit) => digit === '1')
  }

  /** The Indicator's new content changed its size (row 15): a second pass. */
  private checkIndicatorSize(reason: OverflowListChangeReason) {
    const indicator = this.indicator
    if (!this.mounted || !indicator || this.lastIndicatorSize == null) {
      return
    }
    if (indicator.element.hasAttribute('hidden')) {
      return
    }
    const vertical = this.getParams().orientation === 'vertical'
    const size = outerSize(indicator.element, vertical)
    if (Math.abs(size - this.lastIndicatorSize) < SIZE_EPSILON) {
      return
    }
    this.requestPass(reason)
  }

  private isIndicatorHeld(element: HTMLElement) {
    const active = activeElement(ownerDocument(element))
    return contains(element, active) || element.querySelector('[aria-expanded="true"]') != null
  }

  /** Row 28: focus inside an Item about to hide moves before `hidden` is written. */
  private moveFocusOut(
    records: ItemRecord[],
    hidden: boolean[],
    indicator: IndicatorRecord | null,
    indicatorVisible: boolean,
  ) {
    const root = this.root
    if (!root) {
      return
    }
    const active = activeElement(ownerDocument(root))
    if (!active) {
      return
    }
    const index = records.findIndex(
      (record, itemIndex) => hidden[itemIndex] && contains(record.element, active),
    )
    if (index === -1) {
      return
    }
    let target: HTMLElement | SVGElement | undefined
    if (indicator && indicatorVisible) {
      target = tabbable(indicator.element)[0]
    }
    for (let before = index - 1; !target && before >= 0; before -= 1) {
      if (!hidden[before]) {
        target = tabbable(records[before].element).at(-1)
      }
    }
    for (let after = index + 1; !target && after < records.length; after += 1) {
      if (!hidden[after]) {
        target = tabbable(records[after].element)[0]
      }
    }
    target?.focus({ preventScroll: true })
  }

  private recordSizes(
    root: HTMLElement,
    records: ItemRecord[],
    hidden: boolean[],
    indicator: IndicatorRecord | null,
    indicatorVisible: boolean,
  ) {
    this.sizes.set(root, rectOf(root))
    records.forEach((record, index) => {
      if (!hidden[index]) {
        this.sizes.set(record.element, rectOf(record.element))
      }
    })
    if (indicator && indicatorVisible) {
      this.sizes.set(indicator.element, rectOf(indicator.element))
    }
  }

  /**
   * Hidden Items are not observed; an Item that shows again and an Indicator whose content is
   * about to change are observed again in the next frame when the pass ran inside the
   * observer's loop.
   */
  private syncObservations(
    records: ItemRecord[],
    hidden: boolean[],
    indicator: IndicatorRecord | null,
    changed: boolean,
  ) {
    records.forEach((record, index) => {
      if (hidden[index]) {
        this.unobserve(record.element)
      } else {
        this.observe(record.element)
      }
    })
    if (changed && this.inObserverLoop) {
      // Showing More or hiding a tall Item can resize the Root itself. Keep the layout
      // before paint and resume observing its border box on the next frame.
      if (this.root) {
        this.unobserve(this.root)
        this.observe(this.root)
      }
      if (indicator) {
        this.unobserve(indicator.element)
        this.observe(indicator.element)
      }
    }
  }

  private commitCapLayout(records: ItemRecord[], reason: OverflowListChangeReason) {
    const params = this.getParams()
    const indicator = this.indicator
    const { hidden, indicatorVisible } = getOverflowListCapLayout({
      items: records.map((record) => record.params),
      collapseFrom: params.collapseFrom,
      maxVisibleItems: params.maxVisibleItems,
      alwaysVisible: indicator?.params.alwaysVisible ?? false,
    })
    records.forEach((record, index) => {
      if (hidden[index] !== record.element.hasAttribute('hidden')) {
        record.element.toggleAttribute('hidden', hidden[index])
      }
    })
    if (indicator && indicator.element.hasAttribute('hidden') === indicatorVisible) {
      indicator.element.toggleAttribute('hidden', !indicatorVisible)
    }
    this.commit(records, hidden, !indicatorVisible, reason)
  }

  /** Publishes the layout; returns whether the snapshot changed. */
  private commit(
    records: ItemRecord[],
    hidden: boolean[],
    indicatorHidden: boolean,
    reason: OverflowListChangeReason,
  ) {
    const hiddenItems: OverflowListHiddenItem[] = []
    const hiddenKeys = new Set<object>()
    records.forEach((record, index) => {
      if (hidden[index]) {
        hiddenItems.push({ value: record.params.value, index })
        hiddenKeys.add(record.key)
      }
    })
    const previous = this.snapshot
    const sameKeys =
      previous.hidden.size === hiddenKeys.size &&
      Array.from(hiddenKeys).every((key) => previous.hidden.has(key))
    const sameItems = sameHiddenItems(previous.hiddenItems, hiddenItems)
    if (
      previous.committed &&
      sameKeys &&
      sameItems &&
      previous.indicatorHidden === indicatorHidden
    ) {
      this.checkIndicator(hiddenItems.length)
      return false
    }

    const firstCommit = !previous.committed
    this.renderEntries.clear()
    this.snapshot = {
      version: previous.version + 1,
      hiddenItems,
      hiddenCount: hiddenItems.length,
      indicatorHidden,
      overflowing: hiddenItems.length > 0,
      hidden: hiddenKeys,
      committed: true,
    }
    this.checkIndicator(hiddenItems.length)

    if (!sameItems) {
      this.getParams().onHiddenItemsChange?.(
        hiddenItems,
        createChangeEventDetails(firstCommit ? 'initial' : reason),
      )
    }
    this.listeners.forEach((listener) => listener())
    return true
  }

  // -------------------------------------------------------------------------------------------
  // Development warnings (rows 11, 21, 22, 23, 52)

  private checkIndicator(hiddenCount: number) {
    if (hiddenCount > 0 && !this.indicator) {
      this.warnOnce('indicator', OVERFLOW_LIST_NO_INDICATOR_WARNING)
    }
  }

  private checkPass(
    root: HTMLElement,
    rootStyle: CSSStyleDeclaration,
    rootBefore: number,
    records: ItemRecord[],
    hidden: boolean[],
    vertical: boolean,
    fits: boolean,
  ) {
    if (process.env.NODE_ENV === 'production') {
      return
    }
    if (!FLEX_OR_GRID.includes(rootStyle.display)) {
      this.warnOnce('display', OVERFLOW_LIST_NOT_FLEX_WARNING)
    }
    if (!fits) {
      this.warnOnce('pinned', OVERFLOW_LIST_PINNED_FIT_WARNING)
    }
    const previous = this.snapshot
    const setChanged = !previous.committed
      ? hidden.some(Boolean)
      : records.some((record, index) => previous.hidden.has(record.key) !== hidden[index])
    if (setChanged && Math.abs(rootBefore - axisSize(root, vertical)) >= SIZE_EPSILON) {
      this.warnOnce('size', OVERFLOW_LIST_ROOT_SIZE_WARNING)
    }
    records.forEach((record, index) => {
      const element = record.element
      if (hidden[index]) {
        if (getComputedStyle(element).display !== 'none') {
          this.warnOnce('hidden', OVERFLOW_LIST_HIDDEN_OVERRIDDEN_WARNING)
        }
        return
      }
      const overflow = vertical
        ? element.scrollHeight - element.clientHeight
        : element.scrollWidth - element.clientWidth
      if (overflow > 1) {
        this.warnOnce('squeezed', OVERFLOW_LIST_SQUEEZED_ITEM_WARNING)
      }
    })
  }

  private warnOnce(key: string, message: string) {
    if (process.env.NODE_ENV === 'production' || this.warned.has(key)) {
      return
    }
    this.warned.add(key)
    warn(message)
  }
}
const overflowListOptions = /* @__PURE__ */ defineOptions({
  orientation: /* @__PURE__ */ opt.enum(['horizontal', 'vertical'] as const, {
    default: 'horizontal',
    doc: 'The axis the Items are measured on.',
  }),
  collapseFrom: /* @__PURE__ */ opt.enum(['start', 'end'] as const, {
    default: 'end',
    doc: 'The side whose Items hide first, among Items of equal priority.',
  }),
  maxVisibleItems: /* @__PURE__ */ opt.number({
    doc: 'The most Items shown, pinned ones included. The measurement can only hide more.',
  }),
  onHiddenItemsChange: /* @__PURE__ */ opt.callback<
    (hiddenItems: OverflowListHiddenItem[], eventDetails: OverflowListChangeEventDetails) => void
  >({
    doc: 'Called when the set of hidden Items changes, with the hidden Items in DOM order.',
  }),
  labels: /* @__PURE__ */ opt.value<Partial<OverflowListLabels>>({
    doc: "The trigger's name, given to the Indicator's state as `label`; `{count}` is replaced by the\nnumber of hidden Items.",
  }),
  actionsRef: /* @__PURE__ */ opt.value<
    { current: OverflowListActions | null } | ((actions: OverflowListActions | null) => void)
  >({
    doc: 'A ref to imperative actions: `measure()` measures again.',
  }),
  renderBeforeHydration: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether to fit the server-rendered row with an inline script before React hydrates.',
  }),
})

type OverflowListFlags = ResolvedOptions<typeof overflowListOptions>

/** The controller of an instance, made with its state so the server's render order has one too. */
export interface OverflowListControllerBox {
  controller: OverflowListController | undefined
  options: () => OverflowListFlags
  /** Set once the api reads the instance's live options. */
  live: boolean
}

export interface OverflowListView {
  /** The controller's snapshot once the Root is bound; `null` before. */
  readonly snapshot: OverflowListSnapshot | null
  readonly box: OverflowListControllerBox
  /** Set by the `client` stage: the prehydration markers are written until then. */
  readonly hydrated: boolean
}

/** The instance's controller; `options` are the latest the parts were evaluated with. */
function controllerOf(state: OverflowListView, options: OverflowListFlags) {
  const { box } = state
  if (!box.live) box.options = () => options
  if (!box.controller) {
    box.controller = new OverflowListController(() => {
      const current = box.options()
      return {
        orientation: current.orientation,
        collapseFrom: current.collapseFrom,
        maxVisibleItems: current.maxVisibleItems,
        labels: current.labels,
        onHiddenItemsChange: current.onHiddenItemsChange,
      }
    })
  }
  return box.controller
}

interface ItemProps {
  key: object
  value: string | undefined
  pinned: boolean
  priority: number
}

const itemParams = (props: ItemProps): OverflowListItemParams => ({
  value: props.value,
  pinned: props.pinned ?? false,
  priority: props.priority ?? 0,
})

const marked = (state: OverflowListView, options: OverflowListFlags) =>
  options.renderBeforeHydration && !state.hydrated

/** Whether an Item renders hidden: the snapshot's once committed, else by render order. */
const isItemHidden = (state: OverflowListView, options: OverflowListFlags, props: ItemProps) => {
  void state.snapshot
  return controllerOf(state, options).getItemHidden(props.key, itemParams(props))
}

/** The Indicator's state (`hiddenCount`, `label`) and whether it renders hidden; tracks `labels`. */
export function getOverflowListIndicatorState(
  state: OverflowListView,
  options: OverflowListFlags,
  alwaysVisible: boolean = false,
) {
  void state.snapshot
  void options.labels
  return controllerOf(state, options).getIndicatorState({ alwaysVisible })
}

/** The hidden Items, in DOM order, for `HiddenItems`. */
export function getOverflowListHiddenItems(state: OverflowListView, options: OverflowListFlags) {
  void state.snapshot
  return controllerOf(state, options).getHiddenItems()
}

export interface OverflowListApi {
  readonly controller: OverflowListController
  /** The Root's element: the controller mounts on it, `actionsRef` is set; returns the stop. */
  attachRoot(element: Element): () => void
  /** After every commit of the Root: Items reordered or a measured prop changed measure again. */
  afterRender(): void
}

type ActionsRef = OverflowListFlags['actionsRef']

const setRef = (ref: ActionsRef, value: OverflowListActions | null) => {
  if (typeof ref === 'function') ref(value)
  else if (ref) ref.current = value
}

function createApi(context: Context<any, any>): OverflowListApi {
  const state = context.state as OverflowListView
  const controller = controllerOf(state, context.options as OverflowListFlags)
  state.box.options = () => context.options as OverflowListFlags
  state.box.live = true
  return {
    controller,
    attachRoot(element) {
      const stop = controller.subscribe(() => context.set('snapshot', controller.getSnapshot()))
      controller.mount(element as HTMLElement)
      context.set('snapshot', controller.getSnapshot())
      const actions: OverflowListActions = { measure: () => controller.measure('none') }
      let ref = (context.options as OverflowListFlags).actionsRef
      setRef(ref, actions)
      const stopRef = context.instance.watch((tracker) => {
        const next = context.instance.view(tracker).options.actionsRef as ActionsRef
        if (next === ref) return
        setRef(ref, null)
        ref = next
        setRef(ref, actions)
      })
      return () => {
        stopRef()
        stop()
        controller.dispose()
        setRef(ref, null)
      }
    },
    afterRender: () => controller.afterRender(),
  }
}

const rootSnapshot = (state: OverflowListView) => state.snapshot

/**
 * OverflowList as a primitive (01 · The primitive, decision 76): a Root whose row
 * `OverflowListController` measures, one per instance, started when the Root is bound; Items it
 * hides with the `hidden` attribute; and the Indicator holding the app's trigger. Before the Root
 * is bound the Items render the render-order layout of `maxVisibleItems`, as the server does, and
 * with `renderBeforeHydration` they carry the prehydration script's markers until hydration.
 */
export const overflowListPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'overflowList',
  options: overflowListOptions,
  state: () => ({
    snapshot: null as OverflowListSnapshot | null,
    box: {
      controller: undefined,
      options: () => ({}) as never,
      live: false,
    } as OverflowListControllerBox,
    hydrated: false,
  }),
  client: () => ({ hydrated: true }),
  api: (context) => createApi(context as never),
  slots: (slot) => ({
    root: slot({
      attrs: {
        'data-overflowing': (state) => (rootSnapshot(state)?.overflowing ? '' : undefined),
        'data-orientation': (_, options) => options.orientation,
      },
      bind: (el, part) => part.api.attachRoot(el),
      state: (state, options) => {
        const snapshot = rootSnapshot(state)
        return {
          hiddenCount: snapshot?.hiddenCount ?? 0,
          overflowing: snapshot?.overflowing ?? false,
          orientation: options.orientation,
        }
      },
    }),
    item: slot({
      props: {
        key: /* @__PURE__ */ opt.value<object>({ internal: true }),
        value: /* @__PURE__ */ opt.value<string>({
          doc: "The Item's value, given to `OverflowList.HiddenItems` while it is hidden.",
        }),
        pinned: /* @__PURE__ */ opt.boolean({
          default: false,
          doc: 'Whether the Item is never hidden.',
        }),
        priority: /* @__PURE__ */ opt.number({
          default: 0,
          doc: "The Item's priority: lower values hide first.",
        }),
      },
      attrs: {
        hidden: (state, options, props) =>
          isItemHidden(state, options, props as ItemProps) ? '' : undefined,
        'data-pinned': (_, __, props) => ((props as ItemProps).pinned ? '' : undefined),
        [OVERFLOW_LIST_ITEM_MARKER]: (state, options, props) =>
          marked(state, options) ? String((props as ItemProps).priority ?? 0) : undefined,
      },
      bind: (el, part) => {
        const props = () => part.props as ItemProps
        const { controller } = part.api
        const key = props().key
        const cleanup = controller.registerItem(key, el as HTMLElement, itemParams(props()))
        const stop = part.watchProps?.(() => controller.syncItem(key, itemParams(props())))
        return () => {
          stop?.()
          cleanup()
        }
      },
      state: (state, options, props) => ({
        hidden: isItemHidden(state, options, props as ItemProps),
        pinned: Boolean((props as ItemProps).pinned),
      }),
    }),
    indicator: slot({
      props: {
        alwaysVisible: /* @__PURE__ */ opt.boolean({
          default: false,
          doc: 'Whether the Indicator shows while no Item is hidden.',
        }),
      },
      attrs: {
        hidden: (state, options, props) =>
          getOverflowListIndicatorState(state, options, props.alwaysVisible).hidden
            ? ''
            : undefined,
        'data-hidden-count': (state, options, props) =>
          String(getOverflowListIndicatorState(state, options, props.alwaysVisible).hiddenCount),
        [OVERFLOW_LIST_INDICATOR_MARKER]: (state, options, props) =>
          marked(state, options) ? (props.alwaysVisible ? 'always' : '') : undefined,
      },
      bind: (el, part) => {
        const { controller } = part.api
        const params = () => ({
          alwaysVisible: Boolean((part.props as { alwaysVisible?: boolean }).alwaysVisible),
        })
        const cleanup = controller.registerIndicator(el as HTMLElement, params())
        const stop = part.watchProps?.(() => controller.syncIndicator(params()))
        return () => {
          stop?.()
          cleanup()
        }
      },
      state: (state, options, props) => {
        const { hiddenCount, label } = getOverflowListIndicatorState(
          state,
          options,
          props.alwaysVisible,
        )
        return { hiddenCount, label }
      },
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const overflowListTags = { root: 'div', item: 'div', indicator: 'div' } as const

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const overflowListDocs = {
  component: 'OverflowList',
  source: 'packages/ui-dom/src/overflow-list.ts',
  parts: {
    Root: {
      slot: 'root',
      export: 'OverflowListRoot',
      description:
        "Groups a row that shows as many of its Items as fit on one line and hides the rest behind an\nIndicator holding the app's trigger. Writes no role: give it another component's root through\n`render` (`Toolbar.Root`, `Tabs.List`, `Breadcrumb.List`) or a list element.\nRenders a `<div>` element.",
      options: true,
      props: {
        orientation: { type: 'OverflowListOrientation' },
        collapseFrom: { type: 'OverflowListCollapseFrom' },
        onHiddenItemsChange: {
          type: '((hiddenItems: OverflowListHiddenItem[], eventDetails: OverflowListChangeEventDetails) => void)',
        },
        labels: { type: 'Partial<OverflowListLabels>' },
        actionsRef: { type: 'React.Ref<OverflowListActions>' },
      },
      accepted: ['onHiddenItemsChange'],
      attributes: {
        'data-overflowing': 'Present while an Item is hidden.',
        'data-orientation': 'The axis the Items are measured on.',
      },
    },
    Item: {
      slot: 'item',
      export: 'OverflowListItem',
      description:
        'One Item of the row. Hidden with the `hidden` attribute while it does not fit.\nRenders a `<div>` element.',
      props: { value: { type: 'string' } },
      attributes: { 'data-pinned': 'Present when the Item is pinned: it is never hidden.' },
      internal: [OVERFLOW_LIST_ITEM_MARKER],
    },
    Indicator: {
      slot: 'indicator',
      export: 'OverflowListIndicator',
      description:
        "Holds the app's trigger for the hidden Items, placed where the trigger belongs. Hidden while\nno Item is hidden, unless `alwaysVisible`.\nRenders a `<div>` element.",
      props: {
        children: {
          type: 'React.ReactNode | ((state: OverflowListIndicatorState) => React.ReactNode)',
          description: "The trigger, or a function of the Indicator's state that returns it.",
        },
      },
      attributes: { 'data-hidden-count': 'The number of hidden Items.' },
      internal: [OVERFLOW_LIST_INDICATOR_MARKER],
    },
    HiddenItems: {
      export: 'OverflowListHiddenItems',
      description:
        "Calls its function child once per hidden Item, in DOM order, with `{ value, index }`. Placed\ninside the app's popup.\nDoesn't render its own HTML element.",
      bare: true,
      attributes: {},
      props: {
        children: {
          type: '(entry: OverflowListHiddenItem) => React.ReactNode',
          required: true,
          description:
            'Renders one hidden Item: `{ value, index }`, `index` being its place among all Items.',
        },
      },
    },
  },
}

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const overflowListSamples = {
  maxVisibleItems: [undefined, 0, 3],
}

const overflowItem = (value: string, pinned: boolean, priority: number) => ({
  part: 'Item',
  props: { value, pinned, priority },
  children: [value],
})

export const overflowListTree: PartTree = {
  component: 'OverflowList',
  root: {
    part: 'Root',
    options: true,
    children: [
      overflowItem('A', false, 0),
      overflowItem('B', false, 1),
      overflowItem('C', true, 0),
      overflowItem('D', false, 1),
      overflowItem('E', false, 0),
      {
        part: 'Indicator',
        bind: { alwaysVisible: 'alwaysVisible' },
        fn: { args: ['$state'] },
        children: [
          {
            part: 'button',
            props: { type: 'button' },
            bind: { 'aria-label': '$state.label' },
            children: ['+', { read: '$state.hiddenCount' }],
          },
        ],
      },
    ],
  },
}
