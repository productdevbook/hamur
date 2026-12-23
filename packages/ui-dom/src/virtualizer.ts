import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { getTarget } from '@hamur/ui-utils/shadowDom'
import {
  SizeLedger,
  VIRTUALIZER_HEIGHT_ON_HORIZONTAL_WARNING,
  VIRTUALIZER_ITEMS_IN_HOST_WARNING,
  VIRTUALIZER_OBJECT_KEY_WARNING,
  VIRTUALIZER_TABLE_ROW_WARNING,
  VIRTUALIZER_UNBOUNDED_WARNING,
  VIRTUALIZER_WIDTH_ON_VERTICAL_WARNING,
  VirtualizerCssVars,
  createEdgeTrigger,
  diffEdges,
  fromLogicalOffset,
  getAlignedOffset,
  getAnchorCorrection,
  getDefaultOverscanPx,
  getInitialRange,
  getRange,
  getVirtualizerChangeScroll,
  getVirtualizerItemAria,
  getVirtualizerState,
  resolveVirtualizerItemAria,
  splitRetained,
  styleToString,
  toLogicalOffset,
} from '@hamur/ui-core'
import type {
  FollowReading,
  VirtualizerActiveItem,
  VirtualizerAnchor,
  VirtualizerItemAria,
  VirtualizerItemMetrics,
  VirtualizerLayout,
  VirtualizerOrientation,
  VirtualizerRange,
  VirtualizerScrollDirection,
  VirtualizerScrollToIndexOptions,
  VirtualizerSizeEstimate,
  VirtualizerSnapshot,
} from '@hamur/ui-core'
import { defineOptions, definePrimitive, opt } from '@hamur/ui-core/primitive/index'
import type { Context, ResolvedOptions } from '@hamur/ui-core/primitive/index'
import { findScrollableAncestor } from './scrollable'
import { focusable, isFocusable } from './popups/tabbable'
import { Frame, Timeout } from './popups/timeout'
import { scrollToInstantly } from './follow'
import type {
  VirtualizerFollower,
  VirtualizerHandle,
  VirtualizerHost,
  VirtualizerHostState,
  VirtualizerKeysListener,
  VirtualizerRegistry,
} from './virtualizer-host'
import { publishVirtualizer, setVirtualizerElement } from './virtualizer-host'

/**
 * Virtualizer (`docs/design/log/virtualizer.md`): the controller. It resolves the scroller, reads
 * its scroll position, size, padding and direction, measures the rendered rows with a
 * `ResizeObserver`, keeps the active, focused and kept rows mounted, corrects the scroll offset when
 * rows above the first visible one change size, and publishes a render snapshot that the adapters
 * draw. The math is core's.
 */

export type VirtualizerScrollElement = 'self' | 'window' | Element | null

export interface VirtualizerControllerParams {
  /** The items, flat, in navigation order. */
  collection: readonly unknown[]
  getItemKey: ((item: any, index: number) => string | number) | undefined
  /** The number of items of each group, when grouped. */
  groupSizes: readonly number[] | null
  getGroupKey: ((groupIndex: number) => string | number) | undefined
  layout: VirtualizerLayout
  orientation: VirtualizerOrientation
  /** Items per row in the grid layout. */
  columns: number
  itemSize: number | undefined
  estimatedItemSize: VirtualizerSizeEstimate
  estimatedGroupHeaderSize: VirtualizerSizeEstimate | undefined
  columnCount: number | undefined
  columnWidth: VirtualizerSizeEstimate | undefined
  estimatedColumnWidth: VirtualizerSizeEstimate
  columnOverscanPx: number | undefined
  overscanPx: number | undefined
  activeItem: VirtualizerActiveItem | null
  keepMounted: readonly number[]
  /** `aria-setsize` under `'set'`. */
  setSize: number
  itemAria: VirtualizerItemAria
  anchor: VirtualizerAnchor
  scrollElement: VirtualizerScrollElement
  /** The DirectionProvider's direction, for a window scroller. */
  direction: 'ltr' | 'rtl'
  initialIndex: number | undefined
  initialItemCount: number
  initialSnapshot: VirtualizerSnapshot | undefined
  enabled: boolean
  endReachedThreshold: number
  startReachedThreshold: number
  onEndReached: (() => void) | undefined
  onStartReached: (() => void) | undefined
  onRangeChange: ((range: VirtualizerRange) => void) | undefined
}

/** A row the adapter renders: one item (list, table) or a row of `columns` items (grid). */
export interface VirtualizerRow {
  key: string
  /** The item index, or the row index in a grid. */
  index: number
  /** The items of the row. */
  items: readonly number[]
  /** Kept mounted outside the window: laid out off-screen. */
  retained: boolean
}

/** Consecutive rows of one group (or of no group, `group` `-1`), in DOM order. */
export interface VirtualizerSection {
  key: string
  group: number
  /** `'shown'`: laid out before the group's rows; `'hidden'`: mounted for `aria-labelledby`. */
  header: 'shown' | 'hidden' | null
  /** The measuring key of the header. */
  headerKey: string | null
  rows: readonly VirtualizerRow[]
}

export interface VirtualizerRenderSnapshot {
  version: number
  /** Whether the snapshot comes from the scroller (`false` on the server and the first render). */
  mounted: boolean
  enabled: boolean
  /** The rendered items, end exclusive. */
  range: VirtualizerRange
  retainedBefore: readonly number[]
  retainedAfter: readonly number[]
  sections: readonly VirtualizerSection[]
  columns: VirtualizerRange | null
  /** The size of the spacer: every row, the headers and the trailing content. */
  spacerSize: number
  /**
   * Where the window is drawn: from the scrollport start when a horizontal list scrolls itself,
   * else from the list's start.
   */
  windowOffset: number
  /** The table layout's spacer after the window. */
  afterSize: number
  totalSize: number
  totalColumnSize: number
  /** Whether the trailing content is rendered: the range reaches the last row. */
  showTrailing: boolean
}

/** The template's third argument. */
export interface VirtualizerItemProps {
  'data-index': number
  style: Record<string, string | number>
  ref?: ((element: Element | null) => void) | undefined
  'aria-posinset'?: number | undefined
  'aria-setsize'?: number | undefined
  'aria-rowindex'?: number | undefined
  /** The first rendered column (column windowing); not spread onto the element. */
  readonly columnStart?: number | undefined
  /** The end of the rendered columns, exclusive (column windowing); not spread. */
  readonly columnEnd?: number | undefined
}

export interface VirtualizerItemChannel {
  index: number
  props: VirtualizerItemProps
  /** The props a host's Item spreads onto its element. */
  elementProps: Record<string, unknown>
}

export interface VirtualizerActions {
  scrollToIndex(index: number, options?: VirtualizerScrollToIndexOptions): void
  getItemMetrics(index: number): VirtualizerItemMetrics | null
  getIndexAtOffset(offset: number): number | null
  remeasure(): void
  getSnapshot(): VirtualizerSnapshot
}

export interface VirtualizerPropsCheck {
  inHost: boolean
  itemsGiven: boolean
  heightGiven: boolean
  widthGiven: boolean
}

const TRAILING_KEY = '\u0000trailing'
const HEADER_PREFIX = '\u0000g:'
const SETTLE_MS = 150
const MAX_RECONCILE_PASSES = 5
const RETAINED_OFFSET = '-10000px'

/** The window and spacer styles. */
export function getVirtualizerLayoutStyles(options: {
  snapshot: VirtualizerRenderSnapshot
  orientation: VirtualizerOrientation
  selfScroll: boolean
  rtl?: boolean | undefined
}) {
  const { snapshot, orientation, selfScroll } = options
  const vertical = orientation === 'vertical'
  const offset = snapshot.windowOffset
  const translate = vertical
    ? `translateY(${offset}px)`
    : `translateX(${options.rtl ? -offset : offset}px)`
  const root: Record<string, string | number> = {
    [VirtualizerCssVars.totalSize]: `${snapshot.totalSize}px`,
  }
  if (snapshot.columns) {
    root[VirtualizerCssVars.totalColumnSize] = `${snapshot.totalColumnSize}px`
  }
  if (!snapshot.enabled) {
    return { root, spacer: null, window: null }
  }
  if (selfScroll) {
    root.overflow = 'auto'
  }
  root.position = 'relative'
  const spacer: Record<string, string | number> = vertical
    ? { height: snapshot.spacerSize, flexShrink: 0 }
    : { width: snapshot.spacerSize, height: 0, flexShrink: 0 }
  if (vertical && selfScroll) {
    const start = snapshot.mounted ? offset : 0
    const window: Record<string, string | number> = {
      marginTop: start - snapshot.spacerSize,
      height: snapshot.spacerSize - start,
      position: 'relative',
      overflowAnchor: 'none',
    }
    return { root, spacer, window }
  }
  const window: Record<string, string | number> = vertical
    ? { marginTop: -snapshot.spacerSize, height: 0, top: 0 }
    : { width: 0, display: 'flex', insetInlineStart: 0 }
  window.position = selfScroll ? 'sticky' : 'relative'
  if (vertical) {
    // The root's box stays 0 tall, so a ResizeObserver on it never loops with the rows; the margin
    // puts what follows it (an Infinite Scroll Sentinel, a footer) after the rows.
    root.marginBottom = snapshot.spacerSize
  }
  window.overflowAnchor = 'none'
  if (snapshot.mounted) {
    window.transform = translate
  }
  return { root, spacer, window }
}

/** The style of a row wrapper (list and grid layouts). */
export function getVirtualizerRowStyle(options: {
  retained: boolean
  orientation: VirtualizerOrientation
  layout: VirtualizerLayout
  columns: number
}): Record<string, string | number> {
  const style: Record<string, string | number> =
    options.layout === 'grid'
      ? {
          display: 'grid',
          gridTemplateColumns: `repeat(${Math.max(1, options.columns)}, minmax(0, 1fr))`,
        }
      : { display: 'flow-root' }
  if (options.orientation === 'horizontal') {
    style.flexShrink = 0
  }
  return options.retained ? { ...style, ...getRetainedStyle(options.orientation) } : style
}

function getRetainedStyle(orientation: VirtualizerOrientation): Record<string, string | number> {
  return {
    position: 'absolute',
    ...(orientation === 'vertical'
      ? { top: 0, insetInlineStart: 0, insetInlineEnd: 0 }
      : { top: 0, bottom: 0, insetInlineStart: 0 }),
    transform: `translateY(${RETAINED_OFFSET})`,
    pointerEvents: 'none',
  }
}

/** The props of a group header: its id (for the group's `aria-labelledby`), hidden from AT. */
export function getVirtualizerHeaderProps(options: {
  id: string
  hidden: boolean
  ref: ((element: Element | null) => void) | undefined
}) {
  return {
    id: options.id,
    'aria-hidden': true as const,
    ...(options.hidden ? { hidden: true } : {}),
    ...(options.ref ? { ref: options.ref } : {}),
  }
}

interface Model {
  count: number
  entryCount: number
  headers: number[]
  groupStarts: number[]
  keys: string[]
  entryKeys: string[]
  keyToEntry: Map<string, number>
  grid: number
  entryOfItem(index: number): number
  itemsOfEntry(entry: number): number[]
  groupOfEntry(entry: number): number
}

function upperBound(sorted: readonly number[], value: number) {
  let low = 0
  let high = sorted.length
  while (low < high) {
    const middle = (low + high) >> 1
    if (sorted[middle] <= value) {
      low = middle + 1
    } else {
      high = middle
    }
  }
  return low
}

function readPx(value: string | null | undefined) {
  const number = Number.parseFloat(value ?? '')
  return Number.isFinite(number) ? number : 0
}

function isUnrendered(element: Element, size: number) {
  return size === 0 && element.getClientRects().length === 0
}

function isPrimitive(value: unknown) {
  return value == null || (typeof value !== 'object' && typeof value !== 'function')
}

function addTo<T>(listeners: Set<T>, listener: T) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/**
 * The windowing of a `Virtualizer`. The adapter passes a getter of its current params, calls
 * `mount(element)` once the element exists, `sync()` after every render, subscribes to
 * `getRenderSnapshot()`, and gives each rendered row `measureRef(row.key)`.
 */
export class VirtualizerController {
  private snapshot: VirtualizerRenderSnapshot | null = null
  private listeners = new Set<() => void>()
  private element: HTMLElement | null = null
  private scroller: HTMLElement | null = null
  private listenTarget: EventTarget | null = null
  private isWindow = false
  private selfScroll = true
  private model: Model | null = null
  private collection: readonly unknown[] | null = null
  private structure = ''
  private ledger: SizeLedger = new SizeLedger({ count: 0, estimate: 0 })
  private columnLedger: SizeLedger | null = null
  private sizes = new Map<string, number>()
  private keyOfElement = new Map<Element, string>()
  private elementOfKey = new Map<string, Element>()
  private refs = new Map<string, (element: Element | null) => void>()
  private resizeObserver: ResizeObserver | null = null
  private viewportObserver: ResizeObserver | null = null
  private mutationObserver: MutationObserver | null = null
  private cleanups: Array<() => void> = []
  private offset = 0
  private viewport = 0
  private crossOffset = 0
  private crossViewport = 0
  private listOffset = 0
  private crossListOffset = 0
  private scrollPaddingStart = 0
  private scrollPaddingEnd = 0
  private rtl = false
  private direction: VirtualizerScrollDirection = 'none'
  private frame = new Frame()
  private settleTimeout = new Timeout()
  private touching = false
  private momentum = false
  private queuedCorrection = 0
  private focusedEntry: number | null = null
  private focusedKey: string | null = null
  private reconcile: {
    entry: number
    options: VirtualizerScrollToIndexOptions
    passes: number
    /** A jump to the header of a group: at once, and as far as the scroller goes. */
    isGroup?: boolean
  } | null = null
  private pendingScroll: { index: number; options: VirtualizerScrollToIndexOptions } | null = null
  private endTrigger = createEdgeTrigger(0)
  private startTrigger = createEdgeTrigger(0)
  private thresholds = ''
  private endGrew = false
  private startGrew = false
  private lastRange: VirtualizerRange | null = null
  private lastActive = ''
  private lastWrite = 0
  private lastEnabled: boolean | null = null
  private mounted = false
  private warned = new Set<string>()
  private registry: VirtualizerRegistry | null = null
  private itemProps = new Map<number, VirtualizerItemChannel>()
  private itemPropsKey = ''
  private trailingSize = 0
  private tableChecked = false
  private unboundedChecked = false
  private pendingEdgeWrite: (() => number) | null = null
  private entryRange: VirtualizerRange | null = null
  private holdRange = false
  private follower: VirtualizerFollower | null = null
  private tail = 0
  private keysListeners = new Set<VirtualizerKeysListener>()
  private groupElements = new Map<string, HTMLElement>()

  readonly actions: VirtualizerActions
  readonly handle: VirtualizerHandle

  constructor(private readonly getParams: () => VirtualizerControllerParams) {
    this.actions = {
      scrollToIndex: (index, options) => this.scrollToIndex(index, options),
      getItemMetrics: (index) => this.getItemMetrics(index),
      getIndexAtOffset: (offset) => this.getIndexAtOffset(offset),
      remeasure: () => this.remeasure(),
      getSnapshot: () => this.getSnapshot(),
    }
    const params = () => this.getParams()
    this.handle = {
      get enabled() {
        return params().enabled
      },
      get columnCount() {
        return params().columnCount
      },
      scrollToIndex: this.actions.scrollToIndex,
      scrollToColumn: (index) => this.scrollToColumn(index),
      getItemMetrics: this.actions.getItemMetrics,
      getIndexAtOffset: this.actions.getIndexAtOffset,
      remeasure: this.actions.remeasure,
      resetScroll: () => this.resetScroll(),
      getScrollElement: () => this.scroller,
      get anchor() {
        return params().anchor
      },
      readEnd: () => this.readEnd(),
      scrollToEnd: () => {
        if (this.mounted) {
          this.reconcile = null
          this.writeEnd()
          this.update()
        }
      },
      setFollower: (follower) => {
        this.follower = follower
      },
      subscribeKeys: (listener) => addTo(this.keysListeners, listener),
      keepTail: (count) => {
        if (this.tail === count) return
        this.tail = count
        if (this.mounted) this.publish(true, this.holdRange)
      },
      getKeys: () => this.model?.keys ?? [],
      getRowElement: (key) => this.elementOfKey.get(key) ?? null,
      getRowKey: (element) => {
        let node: Element | null = element
        while (node && !this.keyOfElement.has(node)) node = node.parentElement
        return node ? this.keyOfElement.get(node) : undefined
      },
      readGroups: () => this.readGroups(),
      scrollToGroup: (key, options) => this.scrollToGroup(key, options?.paddingStart),
      getGroupElement: (key) => this.getGroupElement(key),
      savePosition: () => this.savePosition(),
    }
  }

  subscribe = (listener: () => void) => addTo(this.listeners, listener)

  /** The current render snapshot; before `mount` the initial rows (`initialItemCount`). */
  getRenderSnapshot = (): VirtualizerRenderSnapshot => {
    if (this.ensureModel() || !this.snapshot) {
      this.publish(false)
    }
    return this.snapshot!
  }

  /** Whether the Virtualizer element is the scroller (`scrollElement="self"`, not a table). */
  isSelfScroll() {
    const params = this.getParams()
    return params.scrollElement === 'self' && params.layout !== 'table'
  }

  isRtl() {
    return this.rtl
  }

  /** The ref that measures the row (or header) with this key. */
  measureRef(key: string) {
    let ref = this.refs.get(key)
    if (!ref) {
      ref = (element: Element | null) => {
        const previous = this.elementOfKey.get(key)
        if (previous && previous !== element) {
          this.resizeObserver?.unobserve(previous)
          this.keyOfElement.delete(previous)
          this.elementOfKey.delete(key)
        }
        if (!element) {
          return
        }
        this.elementOfKey.set(key, element)
        this.keyOfElement.set(element, key)
        // A served row can already contain focus when its measurement key first binds.
        if (this.element && element.matches(':focus-within')) {
          this.focusedKey = this.findRowKey(element)
          this.resolveFocusedEntry()
        }
        this.resizeObserver?.observe(element)
      }
      this.refs.set(key, ref)
    }
    return ref
  }

  trailingRef = (element: Element | null) => this.measureRef(TRAILING_KEY)(element)

  /** The template props of an item: its index, ARIA and column window. Cached per index. */
  getItemProps(index: number, retained = false): VirtualizerItemProps {
    return this.getItemChannel(index, retained).props
  }

  /**
   * What a host's Item reads: its index, the template props, and the part of them it spreads
   * (the ARIA in the list and grid layouts, where the wrapper is measured; everything in a table).
   * Cached per index, so an Item does not render again while its row stays.
   */
  getItemChannel(index: number, retained = false): VirtualizerItemChannel {
    const params = this.getParams()
    const snapshot = this.getRenderSnapshot()
    const columns = snapshot.columns
    const key = `${params.itemAria}|${params.setSize}|${params.layout}|${columns?.start}|${columns?.end}|${snapshot.enabled}`
    if (key !== this.itemPropsKey) {
      this.itemPropsKey = key
      this.itemProps.clear()
    }
    const cacheKey = retained ? -index - 1 : index
    const cached = this.itemProps.get(cacheKey)
    if (cached) {
      return cached
    }
    const table = params.layout === 'table'
    const style: Record<string, string | number> = {}
    if (columns && this.columnLedger) {
      style[VirtualizerCssVars.columnOffset] = `${this.columnLedger.offsetOf(columns.start)}px`
    }
    if (table && retained) {
      Object.assign(style, {
        position: 'absolute',
        transform: `translateY(${RETAINED_OFFSET})`,
        pointerEvents: 'none',
      })
    }
    const aria = getVirtualizerItemAria(params.itemAria, index, params.setSize)
    const props = {
      'data-index': index,
      style,
      ...aria,
    } as VirtualizerItemProps
    if (table && snapshot.enabled) {
      props.ref = this.measureRef(this.model?.entryKeys[this.model.entryOfItem(index)] ?? '')
    }
    if (columns) {
      Object.defineProperty(props, 'columnStart', { value: columns.start, enumerable: false })
      Object.defineProperty(props, 'columnEnd', { value: columns.end, enumerable: false })
    }
    const channel: VirtualizerItemChannel = {
      index,
      props,
      elementProps: table ? (props as unknown as Record<string, unknown>) : aria,
    }
    this.itemProps.set(cacheKey, channel)
    return channel
  }

  /** The id-safe header key of a group. */
  getHeaderKey(group: number) {
    const params = this.getParams()
    return `${HEADER_PREFIX}${params.getGroupKey ? params.getGroupKey(group) : group}`
  }

  /** Records the wrapper of the group whose header has this key, until the returned function. */
  bindGroup(headerKey: string, element: HTMLElement) {
    this.groupElements.set(headerKey, element)
    return () => {
      if (this.groupElements.get(headerKey) === element) this.groupElements.delete(headerKey)
    }
  }

  private readGroups() {
    const { model } = this
    const { enabled, getGroupKey, orientation } = this.getParams()
    if (!this.mounted || !model || orientation !== 'vertical') return []
    return model.headers.map((entry, group) => ({
      key: String(getGroupKey ? getGroupKey(group) : group),
      offset: enabled ? this.listOffset + this.ledger.offsetOf(entry) : undefined,
    }))
  }

  private scrollToGroup(key: string, paddingStart: number | undefined) {
    this.ensureModel()
    const entry = this.model?.keyToEntry.get(HEADER_PREFIX + key)
    const { enabled, orientation } = this.getParams()
    if (entry === undefined || !this.mounted || !enabled || orientation !== 'vertical') return false
    this.reconcile = { entry, options: { align: 'start', paddingStart }, passes: 0, isGroup: true }
    this.stepReconcile()
    this.publish()
    return true
  }

  private getGroupElement(key: string) {
    const headerKey = HEADER_PREFIX + key
    const wrapper = this.groupElements.get(headerKey) ?? null
    if (!this.registry) return wrapper
    const rows = this.snapshot?.sections.find((section) => section.key === headerKey)?.rows ?? []
    for (const row of rows) {
      const element = this.elementOfKey.get(row.key)
      if (!element) continue
      if (isFocusable(element)) return element as HTMLElement
      const inner = focusable(element)[0]
      if (inner) return inner as HTMLElement
    }
    return wrapper
  }

  private savePosition() {
    const { offset } = this
    const anchor = this.getAnchor()
    return () => {
      if (!this.mounted) return
      this.reconcile = null
      const entry = anchor ? this.model?.keyToEntry.get(anchor.key) : undefined
      this.writeScroll(
        anchor && entry !== undefined ? this.ledger.offsetOf(entry) + anchor.within : offset,
        true,
      )
      this.publish()
    }
  }

  mount(element: HTMLElement | null) {
    this.unmount()
    if (!element) {
      return
    }
    this.element = element
    setVirtualizerElement(element, this.handle)
    const win = ownerWindow(element)
    if (typeof win.ResizeObserver === 'function') {
      this.resizeObserver = new win.ResizeObserver((entries) => this.onResize(entries))
      this.elementOfKey.forEach((observed) => this.resizeObserver!.observe(observed))
    }
    this.attachScroller()
    const onFocusIn = (event: Event) => this.onFocusIn(event)
    const onFocusOut = (event: Event) => this.onFocusOut(event as FocusEvent)
    element.addEventListener('focusin', onFocusIn)
    element.addEventListener('focusout', onFocusOut)
    this.cleanups.push(() => {
      element.removeEventListener('focusin', onFocusIn)
      element.removeEventListener('focusout', onFocusOut)
    })
    if (typeof win.MutationObserver === 'function') {
      const html = ownerDocument(element).documentElement
      this.mutationObserver = new win.MutationObserver(() => {
        this.detachScroller()
        this.attachScroller()
        this.update()
      })
      this.mutationObserver.observe(html, {
        attributes: true,
        attributeFilter: ['data-base-ui-scroll-locked'],
      })
    }
    this.mounted = true
    this.ensureModel()
    this.readGeometry()
    this.startTrigger.update(this.offset)
    this.applyInitialPosition()
    this.update()
    publishVirtualizer(element)
  }

  private applyInitialPosition() {
    const params = this.getParams()
    if (!params.enabled || !this.model) {
      return
    }
    if (params.initialSnapshot) {
      this.writeScroll(params.initialSnapshot.offset)
    } else if (params.initialIndex != null) {
      this.scrollToIndex(params.initialIndex, { align: params.anchor === 'end' ? 'end' : 'start' })
    } else if (params.anchor === 'end') {
      this.writeScroll(this.totalSize() - this.viewport)
    }
    if (this.pendingScroll) {
      const pending = this.pendingScroll
      this.pendingScroll = null
      this.scrollToIndex(pending.index, pending.options)
    }
  }

  private attachScroller() {
    const element = this.element
    if (!element) {
      return
    }
    const params = this.getParams()
    const win = ownerWindow(element)
    const doc = ownerDocument(element)
    let scroller: HTMLElement | null
    let isWindow = false
    if (params.scrollElement === 'window') {
      isWindow = true
      scroller = (doc.scrollingElement as HTMLElement | null) ?? doc.documentElement
    } else if (params.scrollElement === 'self' && params.layout !== 'table') {
      scroller = element
    } else if (params.scrollElement && params.scrollElement !== 'self') {
      scroller = params.scrollElement as HTMLElement
    } else {
      const axis = params.orientation === 'vertical' ? 'vertical' : 'horizontal'
      scroller = findScrollableAncestor(element.parentElement, doc.documentElement, axis, true)
      if (!scroller) {
        isWindow = true
        scroller = (doc.scrollingElement as HTMLElement | null) ?? doc.documentElement
      }
    }
    if (scroller === doc.scrollingElement || scroller === doc.documentElement) {
      isWindow = true
    }
    this.scroller = scroller
    this.isWindow = isWindow
    this.selfScroll = scroller === element
    const target: EventTarget = isWindow ? win : scroller
    this.listenTarget = target
    const onScroll = () => this.onScroll()
    const onScrollEnd = () => this.onSettle()
    const onTouchStart = () => {
      this.touching = true
    }
    const onTouchEnd = () => {
      this.touching = false
      this.momentum = true
      this.settleTimeout.start(SETTLE_MS, () => this.onSettle())
    }
    target.addEventListener('scroll', onScroll, { passive: true })
    target.addEventListener('scrollend', onScrollEnd)
    target.addEventListener('touchstart', onTouchStart, { passive: true })
    target.addEventListener('touchend', onTouchEnd, { passive: true })
    target.addEventListener('touchcancel', onTouchEnd, { passive: true })
    const onViewportResize = () => {
      const keeps = this.keepsEndOnResize()
      const before = this.offset + this.listOffset
      this.readGeometry()
      const moved = this.offset + this.listOffset - before
      // A position that moved back was scrolled, or the browser clamped it to the end already.
      if (keeps && moved >= -1 && (this.follower || (moved <= 1 && !this.isPastEndOfSelf()))) {
        this.writeEnd()
      }
      this.update()
      this.reportRange()
    }
    // The document's box grows with the content, so a window scroller is watched by its resize.
    if (isWindow) {
      win.addEventListener('resize', onViewportResize)
    }
    if (typeof win.ResizeObserver === 'function') {
      this.viewportObserver = new win.ResizeObserver(onViewportResize)
      if (!isWindow) {
        this.viewportObserver.observe(scroller)
      }
      if (scroller !== element) {
        this.viewportObserver.observe(element)
      }
    }
    this.cleanups.push(() => {
      win.removeEventListener('resize', onViewportResize)
      target.removeEventListener('scroll', onScroll)
      target.removeEventListener('scrollend', onScrollEnd)
      target.removeEventListener('touchstart', onTouchStart)
      target.removeEventListener('touchend', onTouchEnd)
      target.removeEventListener('touchcancel', onTouchEnd)
    })
  }

  private detachScroller() {
    this.viewportObserver?.disconnect()
    this.viewportObserver = null
    const scrollCleanup = this.cleanups.pop()
    scrollCleanup?.()
  }

  private onFrame = () => {
    this.holdRange = false
    this.update()
  }

  unmount() {
    this.frame.cancel()
    this.holdRange = false
    this.settleTimeout.clear()
    this.viewportObserver?.disconnect()
    this.viewportObserver = null
    this.resizeObserver?.disconnect()
    this.resizeObserver = null
    this.mutationObserver?.disconnect()
    this.mutationObserver = null
    this.cleanups.splice(0).forEach((cleanup) => cleanup())
    if (this.element) {
      setVirtualizerElement(this.element, null)
      publishVirtualizer(this.element)
    }
    this.element = null
    this.scroller = null
    this.listenTarget = null
    this.mounted = false
  }

  dispose() {
    this.unmount()
    this.listeners.clear()
    this.keysListeners.clear()
  }

  /** Registers with a host's registry; the cleanup unregisters. */
  bindHost(registry: VirtualizerRegistry | null) {
    if (!registry) {
      return () => {}
    }
    this.registry = registry
    const unregister = registry.register(this.handle)
    return () => {
      unregister()
      if (this.registry === registry) {
        this.registry = null
      }
    }
  }

  /** Reads the params after a render: the collection, the active item and `enabled`. */
  sync() {
    const params = this.getParams()
    if (this.lastEnabled !== params.enabled) {
      const first = this.lastEnabled == null
      this.lastEnabled = params.enabled
      if (!first) {
        this.registry?.notify()
      }
    }
    const thresholds = `${params.endReachedThreshold}|${params.startReachedThreshold}`
    if (thresholds !== this.thresholds) {
      this.thresholds = thresholds
      this.endTrigger = createEdgeTrigger(params.endReachedThreshold)
      this.startTrigger = createEdgeTrigger(params.startReachedThreshold)
      if (this.mounted) {
        this.startTrigger.update(this.offset)
      }
    }
    this.ensureModel()
    if (this.pendingEdgeWrite) {
      const target = this.pendingEdgeWrite
      this.pendingEdgeWrite = null
      if (target !== this.endOffset) {
        this.writeScroll(target())
      } else {
        this.writeEnd()
      }
    }
    const active = params.activeItem
    const activeKey = active
      ? `${active.index}|${active.scroll}|${active.align}|${active.paddingStart}|${active.paddingEnd}`
      : ''
    const activeChanged = activeKey !== this.lastActive
    this.lastActive = activeKey
    if (active && activeChanged && active.scroll !== false && params.enabled) {
      this.scrollToIndex(active.index, active)
      return
    }
    this.stepReconcile()
    this.update()
  }

  /** The development warnings of the props (row 50), each once per instance. */
  checkProps(check: VirtualizerPropsCheck) {
    if (process.env.NODE_ENV === 'production') {
      return
    }
    const params = this.getParams()
    if (check.inHost && check.itemsGiven) {
      this.warnOnce(VIRTUALIZER_ITEMS_IN_HOST_WARNING)
    }
    if (params.orientation === 'vertical' && check.widthGiven) {
      this.warnOnce(VIRTUALIZER_WIDTH_ON_VERTICAL_WARNING)
    }
    if (params.orientation === 'horizontal' && check.heightGiven) {
      this.warnOnce(VIRTUALIZER_HEIGHT_ON_HORIZONTAL_WARNING)
    }
    if (!params.getItemKey && params.collection.some((item) => !isPrimitive(item))) {
      if (!this.warned.has(VIRTUALIZER_OBJECT_KEY_WARNING)) {
        this.warned.add(VIRTUALIZER_OBJECT_KEY_WARNING)
        console.error(VIRTUALIZER_OBJECT_KEY_WARNING)
      }
    }
  }

  private warnOnce(message: string) {
    if (!this.warned.has(message)) {
      this.warned.add(message)
      console.warn(message)
    }
  }

  private ensureModel() {
    const params = this.getParams()
    const { collection } = params
    const structure = [
      collection.length,
      params.layout,
      params.layout === 'grid' ? params.columns : 1,
      params.groupSizes?.join(',') ?? '',
      params.itemSize ?? '',
      typeof params.estimatedItemSize === 'number' ? params.estimatedItemSize : 'fn',
      typeof params.estimatedGroupHeaderSize === 'number' ? params.estimatedGroupHeaderSize : '',
      params.groupSizes?.map((_, group) => this.getHeaderKey(group)).join() ?? '',
      params.columnCount ?? '',
      typeof params.columnWidth === 'number' ? params.columnWidth : '',
      typeof params.estimatedColumnWidth === 'number' ? params.estimatedColumnWidth : '',
    ].join('|')
    if (this.model && structure === this.structure && collection === this.collection) {
      return false
    }
    const keys = collection.map((item, index) =>
      String(params.getItemKey ? params.getItemKey(item, index) : isPrimitive(item) ? item : index),
    )
    if (
      this.model &&
      structure === this.structure &&
      keys.length === this.model.keys.length &&
      keys.every((key, index) => key === this.model!.keys[index])
    ) {
      this.collection = collection
      return false
    }
    const previous = this.model
    const anchorBefore = this.mounted && previous ? this.getAnchor() : null
    const wasAtEnd = this.follower ? this.follower(false) : this.isAtEnd()
    this.collection = collection
    this.structure = structure
    this.model = this.buildModel(keys, params)
    this.pruneRefs(this.model)
    this.buildLedger(params)
    this.itemPropsKey = ''
    this.resolveFocusedEntry()
    if (previous && this.mounted) {
      queueMicrotask(() => this.keysListeners.forEach((listener) => listener(previous.keys, keys)))
      const change = diffEdges(previous.keys, keys, anchorBefore?.key ?? null)
      this.endGrew = change.type === 'append' && change.count > 0
      this.startGrew = change.type === 'prepend'
      const write = getVirtualizerChangeScroll(change, {
        anchor: params.anchor,
        hasFirstVisible: anchorBefore != null,
        wasAtEnd,
      })
      if (write === 'anchor' && anchorBefore) {
        const entry = this.model.keyToEntry.get(anchorBefore.key)
        if (entry != null) {
          const within = anchorBefore.within
          this.pendingEdgeWrite = () => this.ledger.offsetOf(entry) + within
        }
      } else if (write === 'end') {
        this.pendingEdgeWrite = this.endOffset
      }
    }
    return true
  }

  private pruneRefs(model: Model) {
    this.refs.forEach((_, key) => {
      if (key !== TRAILING_KEY && !model.keyToEntry.has(key) && !this.elementOfKey.has(key)) {
        this.refs.delete(key)
      }
    })
  }

  private buildModel(keys: string[], params: VirtualizerControllerParams): Model {
    const count = keys.length
    const groupSizes = params.layout === 'list' ? params.groupSizes : null
    if (groupSizes && groupSizes.length > 0) {
      const headers: number[] = []
      const groupStarts: number[] = []
      const entryKeys: string[] = []
      let item = 0
      groupSizes.forEach((size, group) => {
        groupStarts.push(item)
        headers.push(entryKeys.length)
        entryKeys.push(this.getHeaderKey(group))
        for (let offset = 0; offset < size && item < count; offset += 1) {
          entryKeys.push(keys[item])
          item += 1
        }
      })
      for (; item < count; item += 1) {
        entryKeys.push(keys[item])
      }
      const keyToEntry = new Map(entryKeys.map((key, entry) => [key, entry]))
      const groupOfItem = (index: number) => Math.max(0, upperBound(groupStarts, index) - 1)
      return {
        count,
        entryCount: entryKeys.length,
        headers,
        groupStarts,
        keys,
        entryKeys,
        keyToEntry,
        grid: 1,
        entryOfItem: (index) => index + groupOfItem(index) + 1,
        itemsOfEntry: (entry) => {
          const group = upperBound(headers, entry) - 1
          return entry === headers[group] ? [] : [entry - group - 1]
        },
        groupOfEntry: (entry) => Math.max(0, upperBound(headers, entry) - 1),
      }
    }
    const grid = params.layout === 'grid' ? Math.max(1, Math.floor(params.columns) || 1) : 1
    const entryCount = Math.ceil(count / grid)
    const entryKeys =
      grid === 1
        ? keys
        : Array.from({ length: entryCount }, (_, row) => `\u0000r:${keys[row * grid]}`)
    return {
      count,
      entryCount,
      headers: [],
      groupStarts: [],
      keys,
      entryKeys,
      keyToEntry: new Map(entryKeys.map((key, entry) => [key, entry])),
      grid,
      entryOfItem: (index) => Math.floor(index / grid),
      itemsOfEntry: (entry) => {
        const items: number[] = []
        for (let index = entry * grid; index < Math.min(count, (entry + 1) * grid); index += 1) {
          items.push(index)
        }
        return items
      },
      groupOfEntry: () => -1,
    }
  }

  private buildLedger(params: VirtualizerControllerParams) {
    const model = this.model!
    if (params.initialSnapshot && this.sizes.size === 0 && !this.mounted) {
      for (const [key, size] of Object.entries(params.initialSnapshot.sizes)) {
        this.sizes.set(key, size)
      }
    }
    this.ledger = new SizeLedger({
      count: model.entryCount,
      estimate: params.estimatedItemSize,
      fixed: params.itemSize,
      headers: model.headers,
      headerEstimate: params.estimatedGroupHeaderSize,
      sampleCount: 3,
    })
    model.entryKeys.forEach((key, entry) => {
      const size = this.sizes.get(key)
      if (size != null) {
        this.ledger.set(entry, size)
      }
    })
    const columnCount = params.layout === 'list' ? undefined : params.columnCount
    this.columnLedger =
      columnCount == null
        ? null
        : new SizeLedger({
            count: columnCount,
            estimate: params.columnWidth ?? params.estimatedColumnWidth,
            fixed: typeof params.columnWidth === 'number' ? params.columnWidth : undefined,
          })
  }

  private totalSize() {
    return this.ledger.total() + this.trailingSize
  }

  private endOffset = () => this.totalSize() - this.viewport

  private isAtEnd() {
    return this.mounted && this.totalSize() - (this.offset + this.viewport) <= 1
  }

  /** Whether an `anchor="end"` list stays at its end: the follower's choice, else it is there. */
  private followsEnd() {
    return (
      this.getParams().anchor === 'end' &&
      (this.follower
        ? this.follower(false)
        : this.isAtEnd() || this.pendingEdgeWrite === this.endOffset)
    )
  }

  /** An outer scroller goes on after the list: a reader past the end has left it. */
  private keepsEndOnResize() {
    return (
      this.getParams().enabled &&
      !this.reconcile &&
      this.followsEnd() &&
      (this.follower !== null ||
        this.selfScroll ||
        this.pendingEdgeWrite === this.endOffset ||
        this.offset - this.endOffset() <= 1)
    )
  }

  /** Only padding follows the rows of a list that scrolls itself: past them is still its end. */
  private isPastEndOfSelf() {
    return this.selfScroll && this.isAtEnd()
  }

  private writeEnd() {
    if (!this.follower || this.follower(true)) {
      this.writeScroll(this.endOffset(), !!this.follower)
    }
  }

  private readEnd(): FollowReading | null {
    if (!this.mounted || this.viewport <= 0) {
      return null
    }
    const max = Math.max(0, this.endOffset())
    const position = Math.min(max, Math.max(0, this.measureOffset()))
    return { position, target: max, max }
  }

  private getAnchor() {
    if (!this.model || this.model.entryCount === 0) {
      return null
    }
    const index = this.ledger.indexAtOffset(Math.max(0, this.offset))
    const offset = this.ledger.offsetOf(index)
    return { index, offset, key: this.model.entryKeys[index], within: this.offset - offset }
  }

  private readGeometry() {
    const element = this.element
    const scroller = this.scroller
    if (!element || !scroller) {
      return
    }
    const params = this.getParams()
    const win = ownerWindow(element)
    const vertical = params.orientation === 'vertical'
    const style = win.getComputedStyle(scroller)
    this.rtl = this.isWindow ? params.direction === 'rtl' : style.direction === 'rtl'
    this.scrollPaddingStart = readPx(vertical ? style.scrollPaddingTop : style.scrollPaddingLeft)
    this.scrollPaddingEnd = readPx(vertical ? style.scrollPaddingBottom : style.scrollPaddingRight)
    if (!vertical && this.rtl) {
      ;[this.scrollPaddingStart, this.scrollPaddingEnd] = [
        readPx(style.scrollPaddingRight),
        readPx(style.scrollPaddingLeft),
      ]
    }
    this.viewport = this.isWindow
      ? vertical
        ? win.innerHeight
        : win.innerWidth
      : vertical
        ? scroller.clientHeight
        : scroller.clientWidth
    this.crossViewport = this.isWindow
      ? vertical
        ? win.innerWidth
        : win.innerHeight
      : vertical
        ? scroller.clientWidth
        : scroller.clientHeight
    if (this.selfScroll) {
      const start = vertical ? style.paddingTop : this.rtl ? style.paddingRight : style.paddingLeft
      this.listOffset = readPx(start)
      this.crossListOffset = readPx(vertical ? style.paddingLeft : style.paddingTop)
    } else {
      const start =
        params.layout === 'table' ? (element.previousElementSibling ?? element) : element
      const rect = start.getBoundingClientRect()
      const scrollerRect = this.isWindow
        ? { top: 0, left: 0, right: win.innerWidth }
        : scroller.getBoundingClientRect()
      const rawScroll = this.readRawScroll()
      if (vertical) {
        this.listOffset =
          rect.top - scrollerRect.top - (this.isWindow ? 0 : scroller.clientTop) + rawScroll.main
        this.crossListOffset =
          rect.left -
          scrollerRect.left -
          (this.isWindow ? 0 : scroller.clientLeft) +
          rawScroll.cross
      } else {
        const fromStart = this.rtl ? scrollerRect.right - rect.right : rect.left - scrollerRect.left
        this.listOffset =
          fromStart +
          toLogicalOffset(rawScroll.main, scroller.scrollWidth, scroller.clientWidth, this.rtl)
        this.crossListOffset = rect.top - scrollerRect.top + rawScroll.cross
      }
    }
    this.readScroll()
  }

  private readRawScroll() {
    const scroller = this.scroller!
    const vertical = this.getParams().orientation === 'vertical'
    if (this.isWindow) {
      const win = ownerWindow(scroller)
      return vertical
        ? { main: win.scrollY, cross: win.scrollX }
        : { main: win.scrollX, cross: win.scrollY }
    }
    return vertical
      ? { main: scroller.scrollTop, cross: scroller.scrollLeft }
      : { main: scroller.scrollLeft, cross: scroller.scrollTop }
  }

  /** The scroll position in the rows' space, read now. */
  private measureOffset() {
    const scroller = this.scroller!
    const { main } = this.readRawScroll()
    return (
      (this.getParams().orientation === 'vertical'
        ? main
        : toLogicalOffset(main, scroller.scrollWidth, scroller.clientWidth, this.rtl)) -
      this.listOffset
    )
  }

  private readScroll() {
    if (!this.scroller) {
      return
    }
    const vertical = this.getParams().orientation === 'vertical'
    const raw = this.readRawScroll()
    this.offset = this.measureOffset()
    const cross = vertical
      ? toLogicalOffset(raw.cross, this.scroller.scrollWidth, this.scroller.clientWidth, this.rtl)
      : raw.cross
    this.crossOffset = cross - this.crossListOffset
  }

  private writeScroll(offset: number, instant = false) {
    const scroller = this.scroller
    if (!scroller) {
      return
    }
    const vertical = this.getParams().orientation === 'vertical'
    const raw = Math.max(0, offset + this.listOffset)
    if (this.isWindow) {
      const win = ownerWindow(scroller)
      win.scrollTo(
        vertical
          ? { top: raw, left: win.scrollX, ...(instant && { behavior: 'instant' }) }
          : { left: fromLogicalOffset(raw, this.rtl), top: win.scrollY },
      )
    } else if (vertical) {
      if (instant) {
        scrollToInstantly(scroller, raw)
      } else {
        scroller.scrollTop = raw
      }
    } else {
      scroller.scrollLeft = fromLogicalOffset(raw, this.rtl)
    }
    this.readScroll()
  }

  private onScroll() {
    this.holdRange = false
    const previous = this.offset
    this.readScroll()
    if (this.reconcile && Math.abs(this.offset - this.lastWrite) > 1) {
      this.reconcile = null
    }
    if (this.offset !== previous) {
      this.direction = this.offset > previous ? 'forward' : 'backward'
    }
    this.settleTimeout.start(SETTLE_MS, () => this.onSettle())
    this.frame.request(this.onFrame)
  }

  private onSettle() {
    this.holdRange = false
    this.settleTimeout.clear()
    const wasMoving = this.direction !== 'none' || this.momentum
    this.direction = 'none'
    this.momentum = false
    if (this.queuedCorrection !== 0 && !this.touching) {
      const correction = this.queuedCorrection
      this.queuedCorrection = 0
      this.writeScroll(this.offset + correction)
    }
    this.update()
    if (wasMoving) {
      this.reportRange()
    }
  }

  private isGesture() {
    return this.touching || this.momentum
  }

  private onResize(entries: ResizeObserverEntry[]) {
    if (!this.model) {
      return
    }
    const params = this.getParams()
    const vertical = params.orientation === 'vertical'
    const anchor = this.getAnchor()
    const followsEnd = this.followsEnd()
    let changed = false
    for (const entry of entries) {
      const key = this.keyOfElement.get(entry.target)
      if (key == null || (entry.target as HTMLElement).hidden) {
        continue
      }
      const box = entry.borderBoxSize?.[0]
      const rect = entry.target.getBoundingClientRect()
      const size = box
        ? vertical
          ? box.blockSize
          : box.inlineSize
        : vertical
          ? rect.height
          : rect.width
      if (isUnrendered(entry.target, size)) {
        continue
      }
      if (key === TRAILING_KEY) {
        if (this.trailingSize !== size) {
          this.trailingSize = size
          changed = true
        }
        continue
      }
      if (this.sizes.get(key) === size) {
        continue
      }
      this.sizes.set(key, size)
      const ledgerEntry = this.model.keyToEntry.get(key)
      if (ledgerEntry != null) {
        this.ledger.set(ledgerEntry, size)
        changed = true
      }
    }
    if (!changed) {
      return
    }
    if (followsEnd) {
      const end = this.endOffset()
      this.writeEnd()
      if (end - this.offset >= 1) {
        this.pendingEdgeWrite = this.endOffset
      }
    } else if (anchor && this.offset > 0 && !this.reconcile) {
      const correction = getAnchorCorrection(this.ledger, anchor)
      if (correction !== 0) {
        if (this.isGesture()) {
          this.queuedCorrection += correction
        } else {
          this.writeScroll(this.offset + correction)
        }
      }
    }
    if (this.reconcile) {
      this.stepReconcile()
    }
    this.holdRange = true
    this.update()
    this.frame.request(this.onFrame)
  }

  private onFocusIn(event: Event) {
    const target = getTarget(event) as Element | null
    const key = this.findRowKey(target)
    if (key == null) {
      return
    }
    this.focusedKey = key
    this.resolveFocusedEntry()
    this.update()
  }

  private onFocusOut(event: FocusEvent) {
    const next = event.relatedTarget as Element | null
    if (next && this.findRowKey(next) != null) {
      return
    }
    if (next == null) {
      const target = getTarget(event) as Element | null
      if (target && !target.isConnected) {
        return
      }
    }
    this.focusedKey = null
    this.focusedEntry = null
    queueMicrotask(() => this.update())
  }

  private findRowKey(target: Element | null) {
    for (const [key, wrapper] of this.groupElements) if (wrapper === target) return key
    let node: Element | null = target
    while (node && node !== this.element) {
      const key = this.keyOfElement.get(node)
      if (key != null && key !== TRAILING_KEY && !key.startsWith(HEADER_PREFIX)) {
        return key
      }
      node = node.parentElement
    }
    return null
  }

  private resolveFocusedEntry() {
    this.focusedEntry =
      this.focusedKey == null ? null : (this.model?.keyToEntry.get(this.focusedKey) ?? null)
  }

  /** Computes the snapshot and publishes it when it changed; fires the edge callbacks. */
  private update() {
    if (!this.model) {
      return
    }
    this.publish(true, this.holdRange)
    this.checkEdges()
    this.checkDevelopment()
  }

  private publish(notify = true, keepRange = false) {
    const next = this.compute(keepRange)
    const previous = this.snapshot
    if (previous && isSameSnapshot(previous, next)) {
      return
    }
    this.snapshot = { ...next, version: (previous?.version ?? -1) + 1 }
    if (notify) {
      this.listeners.forEach((listener) => listener())
    }
  }

  private compute(keepRange = false): Omit<VirtualizerRenderSnapshot, 'version'> {
    const params = this.getParams()
    const model = this.model!
    const empty: VirtualizerRange = { start: 0, end: 0 }
    const total = this.totalSize()
    const columnLedger = this.columnLedger
    const totalColumnSize = columnLedger?.total() ?? 0
    if (!params.enabled) {
      return {
        mounted: this.mounted,
        enabled: false,
        range: { start: 0, end: model.count },
        retainedBefore: [],
        retainedAfter: [],
        sections: this.buildSections({ start: 0, end: model.entryCount }, [], [], -1),
        columns: null,
        spacerSize: 0,
        windowOffset: 0,
        afterSize: 0,
        totalSize: total,
        totalColumnSize,
        showTrailing: true,
      }
    }
    let entryRange: VirtualizerRange
    if (!this.mounted) {
      const initial = getInitialRange({
        count: model.count,
        initialItemCount: params.initialItemCount,
        initialIndex: params.initialIndex,
        anchor: params.anchor,
      })
      entryRange =
        initial.end > initial.start
          ? {
              start: model.entryOfItem(initial.start),
              end: model.entryOfItem(initial.end - 1) + 1,
            }
          : empty
    } else if (keepRange && this.entryRange && this.entryRange.end <= model.entryCount) {
      entryRange = this.entryRange
    } else {
      const firstEstimate = this.ledger.sizeOf(model.headers.length > 0 ? 1 : 0)
      entryRange = getRange({
        offset: this.offset,
        viewport: this.viewport,
        overscanPx: params.overscanPx ?? getDefaultOverscanPx(firstEstimate),
        minRows: 15,
        direction: this.direction,
        count: model.entryCount,
        ledger: this.ledger,
      })
    }
    this.entryRange = this.mounted ? entryRange : null
    const retained = [
      params.activeItem ? model.entryOfItem(params.activeItem.index) : null,
      this.focusedEntry,
      ...Array.from({ length: this.tail }, (_, index) => model.entryCount - 1 - index),
      ...params.keepMounted.map((index) =>
        index >= 0 && index < model.count ? model.entryOfItem(index) : null,
      ),
    ]
    const split = splitRetained(entryRange, retained, model.entryCount)
    const firstGroup = entryRange.end > entryRange.start ? model.groupOfEntry(entryRange.start) : -1
    const leadingHeader =
      firstGroup >= 0 && model.headers[firstGroup] < entryRange.start
        ? model.headers[firstGroup]
        : -1
    const startOffset =
      this.ledger.offsetOf(entryRange.start) -
      (leadingHeader >= 0 ? this.ledger.sizeOf(leadingHeader) : 0)
    const windowOffset = !this.mounted
      ? 0
      : this.selfScroll && params.orientation === 'horizontal'
        ? startOffset - Math.max(0, this.offset)
        : startOffset
    const itemRange = this.toItemRange(entryRange)
    let columns: VirtualizerRange | null = null
    if (columnLedger) {
      const columnCount = columnLedger.count
      columns = this.mounted
        ? getRange({
            offset: this.crossOffset,
            viewport: this.crossViewport,
            overscanPx: params.columnOverscanPx ?? getDefaultOverscanPx(columnLedger.sizeOf(0)),
            minRows: 0,
            direction: 'none',
            count: columnCount,
            ledger: columnLedger,
          })
        : { start: 0, end: Math.min(columnCount, params.initialItemCount) }
    }
    return {
      mounted: this.mounted,
      enabled: true,
      range: itemRange,
      retainedBefore: split.before.flatMap((entry) => model.itemsOfEntry(entry)),
      retainedAfter: split.after.flatMap((entry) => model.itemsOfEntry(entry)),
      sections: this.buildSections(entryRange, split.before, split.after, leadingHeader),
      columns,
      spacerSize: total,
      windowOffset,
      afterSize: Math.max(0, this.ledger.total() - this.ledger.offsetOf(entryRange.end)),
      totalSize: total,
      totalColumnSize,
      showTrailing: entryRange.end >= model.entryCount,
    }
  }

  private toItemRange(entryRange: VirtualizerRange): VirtualizerRange {
    const model = this.model!
    let start = -1
    let end = -1
    for (let entry = entryRange.start; entry < entryRange.end; entry += 1) {
      const items = model.itemsOfEntry(entry)
      if (items.length > 0) {
        if (start === -1) {
          start = items[0]
        }
        end = items[items.length - 1] + 1
      }
    }
    return start === -1 ? { start: 0, end: 0 } : { start, end }
  }

  private buildSections(
    entryRange: VirtualizerRange,
    before: readonly number[],
    after: readonly number[],
    leadingHeader: number,
  ): VirtualizerSection[] {
    const model = this.model!
    const entries: Array<{ entry: number; retained: boolean }> = before.map((entry) => ({
      entry,
      retained: true,
    }))
    for (let entry = entryRange.start; entry < entryRange.end; entry += 1) {
      entries.push({ entry, retained: false })
    }
    after.forEach((entry) => entries.push({ entry, retained: true }))
    const grouped = model.headers.length > 0
    const sections: VirtualizerSection[] = []
    let current: (VirtualizerSection & { rows: VirtualizerRow[] }) | null = null
    for (const { entry, retained } of entries) {
      const group = model.groupOfEntry(entry)
      if (!current || current.group !== group) {
        const headerEntry: number = grouped ? model.headers[group] : -1
        const headerShown: boolean =
          grouped &&
          ((headerEntry >= entryRange.start && headerEntry < entryRange.end) ||
            headerEntry === leadingHeader)
        current = {
          key: grouped ? this.getHeaderKey(group) : '\u0000rows',
          group,
          header: grouped ? (headerShown ? 'shown' : 'hidden') : null,
          headerKey: grouped ? this.getHeaderKey(group) : null,
          rows: [],
        }
        sections.push(current)
      }
      const items = model.itemsOfEntry(entry)
      if (items.length === 0) {
        continue
      }
      current.rows.push({
        key: model.entryKeys[entry],
        index: model.grid > 1 ? entry : items[0],
        items,
        retained,
      })
    }
    return sections
  }

  private checkEdges() {
    const params = this.getParams()
    if (!this.mounted || !params.enabled || !this.model || this.viewport <= 0) {
      return
    }
    const endDistance = this.totalSize() - (this.offset + this.viewport)
    const endGrew = this.endGrew
    const startGrew = this.startGrew
    this.endGrew = false
    this.startGrew = false
    if (this.endTrigger.update(endDistance, endGrew) && params.onEndReached) {
      params.onEndReached()
    }
    if (this.startTrigger.update(Math.max(0, this.offset), startGrew) && params.onStartReached) {
      params.onStartReached()
    }
  }

  private reportRange() {
    const params = this.getParams()
    const snapshot = this.snapshot
    if (!snapshot || !snapshot.mounted || !params.onRangeChange) {
      return
    }
    const range = snapshot.range
    if (
      this.lastRange &&
      this.lastRange.start === range.start &&
      this.lastRange.end === range.end
    ) {
      return
    }
    this.lastRange = range
    params.onRangeChange({ start: range.start, end: range.end })
  }

  private checkDevelopment() {
    if (process.env.NODE_ENV === 'production' || !this.mounted || !this.snapshot?.mounted) {
      return
    }
    const params = this.getParams()
    if (!params.enabled) {
      return
    }
    if (!this.unboundedChecked && this.scroller && !this.isWindow) {
      this.unboundedChecked = true
      const vertical = params.orientation === 'vertical'
      const client = vertical ? this.scroller.clientHeight : this.scroller.clientWidth
      const scroll = vertical ? this.scroller.scrollHeight : this.scroller.scrollWidth
      if (client > 0 && client === scroll && this.model!.count > params.initialItemCount) {
        this.warnOnce(VIRTUALIZER_UNBOUNDED_WARNING)
      }
    }
    if (
      params.layout === 'table' &&
      !this.tableChecked &&
      this.snapshot.range.end > this.snapshot.range.start
    ) {
      this.tableChecked = true
      queueMicrotask(() => {
        const key = this.model?.entryKeys[this.model.entryOfItem(this.snapshot?.range.start ?? 0)]
        if (key != null && !this.elementOfKey.has(key) && this.mounted) {
          this.warnOnce(VIRTUALIZER_TABLE_ROW_WARNING)
        }
      })
    }
  }

  scrollToIndex(index: number, options: VirtualizerScrollToIndexOptions = {}) {
    this.ensureModel()
    const model = this.model
    if (!model || index < 0 || index >= model.count) {
      return
    }
    if (!this.mounted) {
      this.pendingScroll = { index, options }
      return
    }
    this.reconcile = { entry: model.entryOfItem(index), options, passes: 0 }
    this.stepReconcile()
    this.publish()
  }

  scrollToColumn(index: number) {
    const ledger = this.columnLedger
    if (!ledger || !this.getParams().enabled) {
      return false
    }
    if (!this.mounted || !this.scroller || index < 0 || index >= ledger.count) {
      return true
    }
    const target = getAlignedOffset(
      { offset: ledger.offsetOf(index), size: ledger.sizeOf(index) },
      'auto',
      this.crossViewport,
      0,
      0,
      this.crossOffset,
      ledger.total(),
    )
    if (Math.abs(target - this.crossOffset) >= 1) {
      this.writeCrossScroll(target)
      this.publish()
    }
    return true
  }

  private writeCrossScroll(offset: number) {
    const scroller = this.scroller!
    const vertical = this.getParams().orientation === 'vertical'
    const raw = Math.max(0, offset + this.crossListOffset)
    if (this.isWindow) {
      const win = ownerWindow(scroller)
      win.scrollTo(
        vertical
          ? { left: fromLogicalOffset(raw, this.rtl), top: win.scrollY }
          : { top: raw, left: win.scrollX },
      )
    } else if (vertical) {
      scroller.scrollLeft = fromLogicalOffset(raw, this.rtl)
    } else {
      scroller.scrollTop = raw
    }
    this.readScroll()
  }

  private stepReconcile() {
    const reconcile = this.reconcile
    if (!reconcile) {
      return
    }
    const { entry, options } = reconcile
    const offset = this.ledger.offsetOf(entry)
    const paddingStart = options.paddingStart ?? this.scrollPaddingStart
    const target = reconcile.isGroup
      ? Math.max(-this.listOffset, offset - paddingStart)
      : getAlignedOffset(
          { offset, size: this.ledger.sizeOf(entry) },
          options.align ?? 'auto',
          this.viewport,
          paddingStart,
          options.paddingEnd ?? this.scrollPaddingEnd,
          this.offset,
          this.totalSize(),
        )
    if (Math.abs(target - this.offset) >= 1) {
      reconcile.passes += 1
      this.writeScroll(target, reconcile.isGroup)
      this.lastWrite = this.offset
    }
    const measured = this.ledger.isMeasured(entry)
    if (
      reconcile.passes >= MAX_RECONCILE_PASSES ||
      (measured && Math.abs(target - this.offset) < 1)
    ) {
      this.reconcile = null
    }
  }

  getItemMetrics(index: number): VirtualizerItemMetrics | null {
    const model = this.model
    if (!model || index < 0 || index >= model.count) {
      return null
    }
    const entry = model.entryOfItem(index)
    return { offset: this.ledger.offsetOf(entry), size: this.ledger.sizeOf(entry) }
  }

  getIndexAtOffset(offset: number): number | null {
    const model = this.model
    if (!model || model.count === 0) {
      return null
    }
    let entry = this.ledger.indexAtOffset(offset)
    while (entry < model.entryCount && model.itemsOfEntry(entry).length === 0) {
      entry += 1
    }
    const items = model.itemsOfEntry(Math.min(entry, model.entryCount - 1))
    return items[0] ?? null
  }

  remeasure() {
    if (!this.model) {
      return
    }
    const anchor = this.getAnchor()
    this.sizes.clear()
    this.ledger.reset()
    const vertical = this.getParams().orientation === 'vertical'
    this.elementOfKey.forEach((element, key) => {
      if ((element as HTMLElement).hidden) {
        return
      }
      const rect = element.getBoundingClientRect()
      const size = vertical ? rect.height : rect.width
      if (isUnrendered(element, size)) {
        return
      }
      if (key === TRAILING_KEY) {
        this.trailingSize = size
        return
      }
      this.sizes.set(key, size)
      const entry = this.model!.keyToEntry.get(key)
      if (entry != null) {
        this.ledger.set(entry, size)
      }
    })
    if (anchor && this.mounted) {
      this.writeScroll(this.ledger.offsetOf(anchor.index) + anchor.within)
    }
    this.update()
  }

  resetScroll() {
    this.reconcile = null
    if (this.mounted) {
      this.writeScroll(0)
      this.update()
    }
  }

  getSnapshot(): VirtualizerSnapshot {
    return { offset: this.offset, sizes: Object.fromEntries(this.sizes) }
  }
}

function isSameSnapshot(
  a: VirtualizerRenderSnapshot,
  b: Omit<VirtualizerRenderSnapshot, 'version'>,
) {
  if (
    a.mounted !== b.mounted ||
    a.enabled !== b.enabled ||
    a.range.start !== b.range.start ||
    a.range.end !== b.range.end ||
    a.spacerSize !== b.spacerSize ||
    a.windowOffset !== b.windowOffset ||
    a.afterSize !== b.afterSize ||
    a.totalSize !== b.totalSize ||
    a.totalColumnSize !== b.totalColumnSize ||
    a.showTrailing !== b.showTrailing ||
    a.columns?.start !== b.columns?.start ||
    a.columns?.end !== b.columns?.end ||
    a.sections.length !== b.sections.length
  ) {
    return false
  }
  return a.sections.every((section, index) => {
    const other = b.sections[index]
    return (
      section.key === other.key &&
      section.header === other.header &&
      section.rows.length === other.rows.length &&
      section.rows.every(
        (row, rowIndex) =>
          row.key === other.rows[rowIndex].key && row.retained === other.rows[rowIndex].retained,
      )
    )
  })
}

// ---------------------------------------------------------------------------------------------
// The primitive
// ---------------------------------------------------------------------------------------------
const NO_KEPT: readonly number[] = []
const NO_UNBIND = () => {}

type ActionsRef =
  | ((actions: VirtualizerActions | null) => void)
  | { current: VirtualizerActions | null }
  | null
  | undefined

/** An item of a grouped collection. */
export interface VirtualizerPartGroup {
  items: readonly unknown[]
}

const virtualizerOptions = /* @__PURE__ */ defineOptions({
  items: /* @__PURE__ */ opt.value<readonly unknown[]>({
    doc: 'The items, flat or as groups of `{ items }`.',
  }),
  getItemKey: /* @__PURE__ */ opt.callback<(item: any, index: number) => string | number>({
    doc: 'Returns a stable key for an item.',
  }),
  itemHeight: /* @__PURE__ */ opt.number({ doc: 'The height of every row, in px.' }),
  itemWidth: /* @__PURE__ */ opt.number({ doc: 'The width of every item of a horizontal list.' }),
  estimatedItemHeight: /* @__PURE__ */ opt.value<VirtualizerSizeEstimate>({
    doc: 'The height of a row before it is measured.',
  }),
  estimatedItemWidth: /* @__PURE__ */ opt.value<VirtualizerSizeEstimate>({
    doc: 'The width of an item of a horizontal list before it is measured.',
  }),
  orientation: /* @__PURE__ */ opt.enum(['vertical', 'horizontal'] as const, {
    default: 'vertical',
    doc: 'The scroll axis.',
  }),
  layout: /* @__PURE__ */ opt.enum(['list', 'table', 'grid'] as const, {
    default: 'list',
    doc: 'How the rows are rendered.',
  }),
  columns: /* @__PURE__ */ opt.number({ doc: 'Items per row in the grid layout.' }),
  columnCount: /* @__PURE__ */ opt.number({ doc: 'The number of columns, which windows them.' }),
  columnWidth: /* @__PURE__ */ opt.value<VirtualizerSizeEstimate>({
    doc: 'The width of every column, in px, or a function of the column index.',
  }),
  estimatedColumnWidth: /* @__PURE__ */ opt.value<VirtualizerSizeEstimate>({
    default: 120,
    doc: 'The width of a column, in px, without `columnWidth`.',
  }),
  columnOverscanPx: /* @__PURE__ */ opt.number({
    doc: 'The px rendered beyond the columns shown.',
  }),
  overscanPx: /* @__PURE__ */ opt.number({ doc: 'The px rendered beyond the rows shown.' }),
  activeIndex: /* @__PURE__ */ opt.value<number | VirtualizerActiveItem>({
    doc: 'The active item, kept mounted and scrolled to.',
  }),
  keepMounted: /* @__PURE__ */ opt.value<readonly number[]>({
    default: NO_KEPT,
    doc: 'Indexes kept mounted outside the window.',
  }),
  totalItems: /* @__PURE__ */ opt.number({ doc: 'The number of items there are in all.' }),
  itemAria: /* @__PURE__ */ opt.value<VirtualizerItemAria>({
    doc: 'The ARIA the rows get: `set`, `row` or none.',
  }),
  onEndReached: /* @__PURE__ */ opt.callback<() => void>({
    doc: 'Called when the end comes within `endReachedThreshold`.',
  }),
  endReachedThreshold: /* @__PURE__ */ opt.number({
    default: 0,
    doc: 'The distance, in px, from the end that calls `onEndReached`.',
  }),
  onStartReached: /* @__PURE__ */ opt.callback<() => void>({
    doc: 'Called when the start comes within `startReachedThreshold`.',
  }),
  startReachedThreshold: /* @__PURE__ */ opt.number({
    default: 0,
    doc: 'The distance, in px, from the start that calls `onStartReached`.',
  }),
  anchor: /* @__PURE__ */ opt.enum(['start', 'end'] as const, {
    default: 'start',
    doc: 'The edge the scroll position stays at as items change.',
  }),
  scrollElement: /* @__PURE__ */ opt.value<VirtualizerScrollElement>({
    default: 'self',
    doc: 'The scroller: the Virtualizer itself, the window, an element, or the nearest ancestor.',
  }),
  initialIndex: /* @__PURE__ */ opt.number({ doc: 'The item scrolled to on mount.' }),
  initialItemCount: /* @__PURE__ */ opt.number({
    default: 15,
    doc: 'The rows rendered on the server and before mount.',
  }),
  initialSnapshot: /* @__PURE__ */ opt.value<VirtualizerSnapshot>({
    doc: 'A snapshot from `actions.getSnapshot()` restored on mount.',
  }),
  onRangeChange: /* @__PURE__ */ opt.callback<(range: VirtualizerRange) => void>({
    doc: 'Called when the rendered range changes.',
  }),
  getGroupKey: /* @__PURE__ */ opt.callback<
    (group: VirtualizerPartGroup, groupIndex: number) => string | number
  >({ doc: 'Returns a stable key for a group.' }),
  estimatedGroupHeaderHeight: /* @__PURE__ */ opt.value<VirtualizerSizeEstimate>({
    doc: 'The height of a group header before it is measured.',
  }),
  enabled: /* @__PURE__ */ opt.boolean({
    default: true,
    doc: 'Whether the rows are windowed.',
  }),
  actionsRef: /* @__PURE__ */ opt.value<ActionsRef>({ doc: 'A ref to imperative actions.' }),
  /** The component the Virtualizer windows (a Listbox, a Tree), from the renderer's context. */
  host: /* @__PURE__ */ opt.value<VirtualizerHost | null>({ internal: true }),
  /** That host's collection, groups, active item and columns. */
  hostState: /* @__PURE__ */ opt.value<VirtualizerHostState | null>({ internal: true }),
  /** The DirectionProvider's direction, for a window scroller. */
  direction: /* @__PURE__ */ opt.enum(['ltr', 'rtl'] as const, { default: 'ltr', internal: true }),
})

export type VirtualizerOptions = ResolvedOptions<typeof virtualizerOptions>

export interface VirtualizerBox {
  controller: VirtualizerController | undefined
  options: () => VirtualizerOptions
  live: boolean
  /** The flattened collection of the last source, kept while the source is the same array. */
  flat: [unknown, readonly unknown[], readonly VirtualizerPartGroup[] | null, number[] | null]
}

/** The instance's state, as the attributes read it. */
export interface VirtualizerView {
  /** The controller's last published version once the Root is bound; `0` before (the server). */
  readonly version: number
  readonly box: VirtualizerBox
}

function isGroupList(
  items: readonly unknown[] | undefined,
): items is readonly VirtualizerPartGroup[] {
  const first = items?.[0] as { items?: unknown } | undefined
  return first != null && typeof first === 'object' && Array.isArray(first.items)
}

function toActiveItem(
  value: number | VirtualizerActiveItem | null | undefined,
): VirtualizerActiveItem | null {
  if (value == null) {
    return null
  }
  return typeof value === 'number' ? (value < 0 ? null : { index: value }) : value
}

/** The source the rows are drawn from: the host's collection inside a host, else `items`. */
function sourceOf(box: VirtualizerBox, options: VirtualizerOptions) {
  const { host, hostState } = options
  const source = host && hostState ? (hostState.groups ?? hostState.collection) : options.items
  if (box.flat[0] !== source) {
    const groups = isGroupList(source as readonly unknown[] | undefined)
      ? (source as readonly VirtualizerPartGroup[])
      : null
    box.flat = [
      source,
      groups ? groups.flatMap((group) => group.items) : ((source ?? NO_KEPT) as readonly unknown[]),
      groups,
      groups ? groups.map((group) => group.items.length) : null,
    ]
  }
  return box.flat
}

/** The layout the rows take: a host's own, else the `layout` option. */
export const getVirtualizerPartLayout = (options: VirtualizerOptions): VirtualizerLayout =>
  options.host?.layout ?? options.layout

function paramsOf(box: VirtualizerBox): VirtualizerControllerParams {
  const options = box.options()
  const { host, hostState } = options
  const [, collection, groups, groupSizes] = sourceOf(box, options)
  const layout = getVirtualizerPartLayout(options)
  const vertical = options.orientation === 'vertical'
  const { getGroupKey } = options
  return {
    collection,
    getItemKey: options.getItemKey ?? host?.getItemKey,
    groupSizes,
    getGroupKey: getGroupKey
      ? (groupIndex) => getGroupKey(groups?.[groupIndex] as VirtualizerPartGroup, groupIndex)
      : undefined,
    layout,
    orientation: options.orientation,
    columns: options.columns ?? hostState?.columns ?? 1,
    itemSize: vertical ? options.itemHeight : options.itemWidth,
    estimatedItemSize: (vertical ? options.estimatedItemHeight : options.estimatedItemWidth) ?? 32,
    estimatedGroupHeaderSize: options.estimatedGroupHeaderHeight,
    columnCount: options.columnCount,
    columnWidth: options.columnWidth,
    estimatedColumnWidth: options.estimatedColumnWidth,
    columnOverscanPx: options.columnOverscanPx,
    overscanPx: options.overscanPx,
    activeItem: toActiveItem(options.activeIndex ?? hostState?.activeItem),
    keepMounted: options.keepMounted,
    setSize: options.totalItems ?? collection.length,
    itemAria: resolveVirtualizerItemAria({ host: host?.itemAria, prop: options.itemAria, layout }),
    anchor: options.anchor,
    scrollElement: options.scrollElement,
    direction: options.direction,
    initialIndex: options.initialIndex,
    initialItemCount: options.initialItemCount,
    initialSnapshot: options.initialSnapshot,
    enabled: options.enabled,
    endReachedThreshold: options.endReachedThreshold,
    startReachedThreshold: options.startReachedThreshold,
    onEndReached: options.onEndReached,
    onStartReached: options.onStartReached,
    onRangeChange: options.onRangeChange,
  }
}

/** The instance's controller, made with its state so the server renders its first rows too. */
function controllerOf(state: VirtualizerView, options: VirtualizerOptions) {
  const { box } = state
  if (!box.live) box.options = () => options
  box.controller ??= new VirtualizerController(() => paramsOf(box))
  return box.controller
}

/**
 * What a renderer draws: the controller's render snapshot (the rows, the sections, the sizes), read
 * again on each render so a new collection is drawn in that render, with the flat collection and
 * the groups.
 */
export function getVirtualizerPartView(state: VirtualizerView, options: VirtualizerOptions) {
  // Read so a published version renders again.
  void state.version
  const controller = controllerOf(state, options)
  const [, collection, groups] = sourceOf(state.box, options)
  return { controller, snapshot: controller.getRenderSnapshot(), collection, groups }
}

/** The Root's, the spacer's and the window's styles; a renderer draws the spacer and the window when they have one. */
export const getVirtualizerPartLayoutStyles = (
  state: VirtualizerView,
  options: VirtualizerOptions,
) => {
  const { controller, snapshot } = getVirtualizerPartView(state, options)
  return getVirtualizerLayoutStyles({
    snapshot,
    orientation: options.orientation,
    selfScroll: controller.isSelfScroll(),
    rtl: controller.isRtl(),
  })
}

const styleOf = (style: Record<string, string | number> | null) =>
  style ? styleToString(style) : undefined

export interface VirtualizerApi {
  readonly controller: VirtualizerController
  /** Mounts the controller on the Root's element, registers with the host, assigns `actionsRef`. */
  attachRoot(element: Element): () => void
  /** Called by the renderer after every commit of the Root: reads the params, checks the props. */
  afterRender(): void
}

const setRef = (target: ActionsRef, value: VirtualizerActions | null) => {
  if (typeof target === 'function') target(value)
  else if (target) target.current = value
}

function createApi(context: Context<any, any>): VirtualizerApi {
  const state = context.state as VirtualizerView
  const controller = controllerOf(state, context.options as VirtualizerOptions)
  state.box.options = () => context.options as VirtualizerOptions
  state.box.live = true
  const options = () => context.options as VirtualizerOptions
  return {
    controller,
    attachRoot(element) {
      const stop = controller.subscribe(() =>
        context.set('version', controller.getRenderSnapshot().version),
      )
      let mountedWith: unknown[] = []
      let unbindHost = NO_UNBIND
      let host: VirtualizerHost | null | undefined
      let actions = options().actionsRef
      setRef(actions, controller.actions)
      const stopWatch = context.instance.watch((tracker) => {
        const next = context.instance.view(tracker).options as VirtualizerOptions
        const key = [next.scrollElement, getVirtualizerPartLayout(next), next.orientation]
        if (!key.every((part, index) => Object.is(part, mountedWith[index]))) {
          mountedWith = key
          controller.mount(element as HTMLElement)
        }
        if (next.host !== host) {
          unbindHost()
          host = next.host
          unbindHost = controller.bindHost(host?.registry ?? null)
        }
        if (next.actionsRef !== actions) {
          setRef(actions, null)
          actions = next.actionsRef
          setRef(actions, controller.actions)
        }
      })
      context.set('version', controller.getRenderSnapshot().version)
      return () => {
        stopWatch()
        stop()
        unbindHost()
        controller.dispose()
        setRef(actions, null)
      }
    },
    afterRender() {
      controller.sync()
      if (process.env.NODE_ENV !== 'production') {
        const current = options()
        controller.checkProps({
          inHost: current.host != null,
          itemsGiven: current.items != null,
          heightGiven: current.itemHeight != null || current.estimatedItemHeight != null,
          widthGiven: current.itemWidth != null || current.estimatedItemWidth != null,
        })
        current.host?.warnUnsupportedConfiguration({
          layout: getVirtualizerPartLayout(current),
          orientation: current.orientation,
          grouped: sourceOf(state.box, current)[2] != null,
        })
      }
    },
  }
}

const apiOf = (part: { api: unknown }) => part.api as VirtualizerApi

type MeasuredPart = {
  api: unknown
  props: unknown
  watchProps?(fn: () => void): () => void
}

/** Measures the element under the key its props give, while they give one (the rows are windowed). */
const measured =
  (keyOf: (props: Record<string, unknown>) => string | undefined) =>
  (el: Element, part: MeasuredPart) => {
    const { controller } = apiOf(part)
    let key: string | undefined
    const sync = () => {
      const next = keyOf(part.props as Record<string, unknown>)
      if (next === key) return
      if (key !== undefined) controller.measureRef(key)(null)
      key = next
      if (key !== undefined) controller.measureRef(key)(el)
    }
    sync()
    const stop = part.watchProps?.(sync)
    return () => {
      stop?.()
      if (key !== undefined) controller.measureRef(key)(null)
    }
  }

/**
 * Virtualizer as a primitive (01 · The primitive): the Root (a `<div>`, a `<tbody>` in the table
 * layout) the renderer draws the controller's rows into, the spacer and the window that place them,
 * the row wrappers and group wrappers (keyed by their key), the trailing content wrapper, and the
 * table layout's padding rows. `VirtualizerController` is its runtime, one per instance, made with
 * the state so the server renders the initial rows; it is mounted while the Root is bound and
 * publishes a new `version` per render snapshot. The renderer reads `getVirtualizerPartView` in
 * render, renders each row's items with the app's template, and calls `afterRender()` after every
 * commit of the Root.
 */
export const virtualizerPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'virtualizer',
  options: virtualizerOptions,
  state: () => ({
    version: 0,
    box: {
      controller: undefined,
      options: () => ({}),
      live: false,
      flat: [undefined, NO_KEPT, null, null],
    } as unknown as VirtualizerBox,
  }),
  api: (context) => createApi(context as never),
  slots: (slot) => ({
    root: slot({
      attrs: {
        style: (state, options) => styleOf(getVirtualizerPartLayoutStyles(state, options).root),
        'data-empty': (state, options) =>
          getVirtualizerPartView(state, options).collection.length === 0 ? '' : undefined,
        'data-orientation': (_, options) => options.orientation,
      },
      bind: (el, part) => apiOf(part).attachRoot(el),
      state: (state, options) => {
        const { snapshot, collection } = getVirtualizerPartView(state, options)
        return getVirtualizerState({
          empty: collection.length === 0,
          totalSize: snapshot.totalSize,
          orientation: options.orientation,
        })
      },
    }),
    spacer: slot({
      attrs: {
        role: 'presentation',
        style: (state, options) => styleOf(getVirtualizerPartLayoutStyles(state, options).spacer),
      },
    }),
    window: slot({
      attrs: {
        role: 'presentation',
        style: (state, options) => styleOf(getVirtualizerPartLayoutStyles(state, options).window),
      },
    }),
    row: slot({
      props: {
        key: /* @__PURE__ */ opt.value<string>({ internal: true }),
        row: /* @__PURE__ */ opt.value<VirtualizerRow>({ internal: true }),
        measured: /* @__PURE__ */ opt.boolean({ internal: true }),
      },
      attrs: {
        role: 'presentation',
        'data-index': (_, __, props) => (props.row ? String(props.row.index) : undefined),
        style: (state, options, props) => {
          if (!props.row) return undefined
          const { snapshot } = getVirtualizerPartView(state, options)
          return styleToString(
            getVirtualizerRowStyle({
              retained: snapshot.enabled && props.row.retained,
              orientation: options.orientation,
              layout: getVirtualizerPartLayout(options),
              columns: options.columns ?? options.hostState?.columns ?? 1,
            }),
          )
        },
      },
      bind: /* @__PURE__ */ measured((props) =>
        props.measured ? (props.row as VirtualizerRow).key : undefined,
      ),
    }),
    group: slot({
      props: {
        key: /* @__PURE__ */ opt.value<string>({ internal: true }),
        labelledBy: /* @__PURE__ */ opt.string({ internal: true }),
      },
      attrs: {
        role: 'group',
        'aria-labelledby': (_, __, props) => props.labelledBy,
      },
      bind: (el, part) => {
        const { controller } = apiOf(part)
        let key: string | undefined
        let release: (() => void) | undefined
        const sync = () => {
          if (part.props.key === key) return
          release?.()
          key = part.props.key
          release = key === undefined ? undefined : controller.bindGroup(key, el as HTMLElement)
        }
        sync()
        const stop = part.watchProps?.(sync)
        return () => {
          stop?.()
          release?.()
        }
      },
    }),
    trailing: slot({
      props: { measured: /* @__PURE__ */ opt.boolean({ internal: true }) },
      attrs: { role: 'presentation' },
      bind: /* @__PURE__ */ measured((props) => (props.measured ? TRAILING_KEY : undefined)),
    }),
    padding: slot({
      props: {
        key: /* @__PURE__ */ opt.enum(['before', 'after'] as const, { internal: true }),
      },
      attrs: {
        'aria-hidden': 'true',
        style: (state, options, props) => {
          const { snapshot } = getVirtualizerPartView(state, options)
          const size = props.key === 'before' ? snapshot.windowOffset : snapshot.afterSize
          return styleToString({ height: snapshot.mounted ? size : 0 })
        },
      },
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`); the Root is a `<tbody>` in a table. */
export const virtualizerTags = {
  root: 'div',
  spacer: 'div',
  window: 'div',
  row: 'div',
  group: 'div',
  trailing: 'div',
  padding: 'tr',
} as const

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const virtualizerSamples = {
  initialItemCount: [undefined, 3],
  totalItems: [undefined, 100],
  scrollElement: [undefined, 'window'],
}
