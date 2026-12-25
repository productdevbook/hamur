import type { PartNode, PartTree } from '@hamur/ui-core/primitive/index'
import {
  DEFAULT_INFINITE_SCROLL_LABELS,
  INFINITE_SCROLL_END_SENTINEL_BEFORE_WARNING,
  INFINITE_SCROLL_FEED_CHILD_WARNING,
  INFINITE_SCROLL_LOADING_STATUS_DELAY,
  INFINITE_SCROLL_SENTINEL_IN_FEED_WARNING,
  INFINITE_SCROLL_SIDES,
  INFINITE_SCROLL_UNLABELED_ARTICLE_WARNING,
  INFINITE_SCROLL_UNNAMED_TRIGGER_WARNING,
  INFINITE_SCROLL_VIRTUALIZER_COUNT_WARNING,
  INFINITE_SCROLL_VIRTUALIZER_SCROLLER_WARNING,
  createChangeEventDetails,
  createEdgeTrigger,
  getInfiniteScrollAnnouncement,
  getInfiniteScrollEdgeDistance,
  getInfiniteScrollKeyAction,
  getInfiniteScrollNoEdgeWarning,
  getInfiniteScrollRootMargin,
  getInfiniteScrollSetSize,
  getInfiniteScrollSideStatus,
  isInfiniteScrollAutomaticReason,
  isInfiniteScrollFocusEdge,
  mergeTagListLabels,
  shouldInfiniteScrollLoad,
  styleToString,
  toNativeEvent,
} from '@hamur/ui-core'
import type {
  InfiniteScrollActions,
  InfiniteScrollLabels,
  InfiniteScrollLoadDetails,
  InfiniteScrollLoadReason,
  InfiniteScrollMode,
  InfiniteScrollOrientation,
  InfiniteScrollRect,
  InfiniteScrollSide,
  InfiniteScrollSideStatus,
  Props,
} from '@hamur/ui-core'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { activeElement, contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { warn } from '@hamur/ui-utils/warn'
import { defineOptions, definePrimitive, opt, pressable } from '@hamur/ui-core/primitive/index'
import type { Context, ResolvedOptions } from '@hamur/ui-core/primitive/index'
import { HELD } from './primitive/bind'
import { isEditableTarget } from './editable-target'
import { LiveStatus } from './live-status'
import { getTabbableNearElement } from './popups/tabbable'
import { Frame, Timeout } from './popups/timeout'
import { correctScrollAnchor, recordScrollAnchor, refreshScrollAnchor } from './scroll-anchor'
import { suspendScrollAnchoring } from './scroll-anchoring'
import { findScrollableAncestor } from './scrollable'
import { findVirtualizerHandle } from './virtualizer-host'
import type { VirtualizerHandle } from './virtualizer-host'

export interface InfiniteScrollSideParams {
  hasMore: boolean
  /** The app's flag; `undefined` derives it from the promise `onLoadMore` returned. */
  loading: boolean | undefined
  /** The app's flag; `undefined` derives it from the promise's rejection. */
  error: boolean | undefined
}

export interface InfiniteScrollControllerParams {
  onLoadMore: ((details: InfiniteScrollLoadDetails) => unknown) | undefined
  sides: Record<InfiniteScrollSide, InfiniteScrollSideParams>
  mode: InfiniteScrollMode
  threshold: number
  maxAutoLoads: number
  itemCount: number | undefined
  totalCount: number | undefined
  orientation: InfiniteScrollOrientation
  disabled: boolean
  labels: Partial<InfiniteScrollLabels> | undefined
}

export interface InfiniteScrollSideSnapshot {
  /** A promise `onLoadMore` returned has not settled. */
  pending: boolean
  /** The last promise rejected. */
  error: boolean
  /** Automatic loads since mount or `reset()`. */
  autoLoads: number
}

export interface InfiniteScrollSnapshot {
  version: number
  start: InfiniteScrollSideSnapshot
  end: InfiniteScrollSideSnapshot
  /** The index of the Article that holds the Tab stop, `null` before one held focus. */
  currentIndex: number | null
}

export interface InfiniteScrollSideState {
  status: InfiniteScrollSideStatus
  loading: boolean
  /** Manual mode or the cap on automatic loads. */
  paused: boolean
  disabled: boolean
}

interface SideRuntime {
  edge: ReturnType<typeof createEdgeTrigger>
  edgeThreshold: number
  readonly loadingTimeout: Timeout
  readonly recheckFrame: Frame
  abort: AbortController | null
  pending: boolean
  promiseError: boolean
  autoLoads: number
  /** A call started a load that no render has shown yet. */
  calling: boolean
  /** The status of the last render, `null` before the first. */
  status: InfiniteScrollSideStatus | null
  /** A call started a load whose end no render has shown yet. */
  started: boolean
  countAtLoad: number
  boundary: HTMLElement | null
  /** `reset()` ended the load: its end says nothing. */
  silenced: boolean
  /** The Trigger a press loaded from, with the Articles mounted then. */
  pressed: { trigger: Element; articles: Set<HTMLElement> } | null
  sentinel: HTMLElement | null
  observer: IntersectionObserver | null
  observerKey: string
  triggers: Set<HTMLElement>
}

function createSideRuntime(threshold: number): SideRuntime {
  return {
    edge: createEdgeTrigger(threshold),
    edgeThreshold: threshold,
    loadingTimeout: new Timeout(),
    recheckFrame: new Frame(),
    abort: null,
    pending: false,
    promiseError: false,
    autoLoads: 0,
    calling: false,
    status: null,
    started: false,
    countAtLoad: 0,
    boundary: null,
    silenced: false,
    pressed: null,
    sentinel: null,
    observer: null,
    observerKey: '',
    triggers: new Set(),
  }
}

function getSideSnapshot(runtime: SideRuntime): InfiniteScrollSideSnapshot {
  return {
    pending: runtime.pending,
    error: runtime.promiseError,
    autoLoads: runtime.autoLoads,
  }
}

function isThenable(value: unknown): value is PromiseLike<unknown> {
  return (
    value != null &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof (value as PromiseLike<unknown>).then === 'function'
  )
}

function byDocumentOrder(a: Element, b: Element) {
  if (a === b) {
    return 0
  }
  return a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1
}

function setAttribute(element: HTMLElement, name: string, value: string) {
  if (element.getAttribute(name) !== value) {
    element.setAttribute(name, value)
  }
}

/**
 * Owns an Infinite Scroll's behaviour (`docs/design/log/infinite-scroll.md`, decision 75): the
 * load calls and their promise path, the observers and the edge distance, arming and chaining,
 * the cap, the focus trigger, the Feed keys, the roving Tab stop, focus after a Trigger load, the
 * start-side correction, the announcements and the development warnings. An adapter renders the
 * parts from `getSideState`, spreads the prop getters, registers each part's element and calls
 * `afterRender()` after every render. No adapter decides a load or a key.
 */
export class InfiniteScrollController {
  private readonly listeners = new Set<() => void>()
  private readonly status = new LiveStatus()
  private readonly sides: Record<InfiniteScrollSide, SideRuntime>
  private readonly articles = new Map<HTMLElement, () => number | undefined>()
  private readonly warned = new Set<string>()
  private readonly checkTimeout = new Timeout()
  private readonly focusFrame = new Frame()
  private readonly startFrame = new Frame()
  private readonly syncScheduled = { value: false }
  private ordered: HTMLElement[] | null = null
  private root: HTMLElement | null = null
  private feed: HTMLElement | null = null
  private mounted = false
  private current: HTMLElement | null = null
  private focusedArticle: HTMLElement | null = null
  private lastCount = -1
  private pendingTriggerFocus: InfiniteScrollSide | null = null
  private correctStart: (() => void) | null = null
  private startScrollCleanup: (() => void) | null = null
  private snapshot: InfiniteScrollSnapshot

  constructor(private readonly getParams: () => InfiniteScrollControllerParams) {
    const { threshold } = getParams()
    this.sides = { start: createSideRuntime(threshold), end: createSideRuntime(threshold) }
    this.snapshot = this.createSnapshot(0)
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  getSnapshot = (): InfiniteScrollSnapshot => this.snapshot

  private createSnapshot(version: number): InfiniteScrollSnapshot {
    const current = this.current && this.articles.has(this.current) ? this.current : null
    return {
      version,
      start: getSideSnapshot(this.sides.start),
      end: getSideSnapshot(this.sides.end),
      currentIndex: current ? this.getArticleIndex(current) : null,
    }
  }

  private notify() {
    this.snapshot = this.createSnapshot(this.snapshot.version + 1)
    this.listeners.forEach((listener) => listener())
  }

  // -------------------------------------------------------------------------------------------
  // Lifecycle

  /** Registers the Root; the status region is set with `setStatusElement`. */
  mount(root: HTMLElement | null) {
    this.root = root
    this.mounted = true
    this.scheduleCheck()
  }

  /** Aborts pending loads, disconnects the observers and clears every timer. */
  dispose() {
    this.mounted = false
    INFINITE_SCROLL_SIDES.forEach((side) => {
      const runtime = this.sides[side]
      runtime.abort?.abort()
      runtime.abort = null
      runtime.pending = false
      runtime.loadingTimeout.clear()
      runtime.recheckFrame.cancel()
      runtime.observer?.disconnect()
      runtime.observer = null
      runtime.observerKey = ''
    })
    this.checkTimeout.clear()
    this.focusFrame.cancel()
    this.clearStartRecord()
    this.status.clear()
  }

  setStatusElement(element: HTMLElement | null) {
    this.status.setStatusElement(element)
  }

  getStatusProps(): Props {
    return this.status.getStatusProps()
  }

  // -------------------------------------------------------------------------------------------
  // State

  private getLabels(): InfiniteScrollLabels {
    return mergeTagListLabels(DEFAULT_INFINITE_SCROLL_LABELS, this.getParams().labels)
  }

  getStatus(side: InfiniteScrollSide): InfiniteScrollSideStatus {
    const params = this.getParams().sides[side]
    const runtime = this.sides[side]
    return getInfiniteScrollSideStatus({
      hasMore: params.hasMore,
      loading: params.loading ?? runtime.pending,
      error: params.error ?? runtime.promiseError,
    })
  }

  isPaused(side: InfiniteScrollSide) {
    const params = this.getParams()
    return params.mode === 'manual' || this.sides[side].autoLoads >= params.maxAutoLoads
  }

  getSideState(side: InfiniteScrollSide): InfiniteScrollSideState {
    const status = this.getStatus(side)
    return {
      status,
      loading: status === 'loading',
      paused: this.isPaused(side),
      disabled: this.getParams().disabled,
    }
  }

  /** The loaded count: `itemCount`, else the mounted Articles. */
  getCount() {
    return this.getParams().itemCount ?? this.articles.size
  }

  /** Whether no Article is loaded and no side loads (`data-empty`). */
  isEmpty() {
    return this.getCount() === 0 && !this.isLoading()
  }

  isLoading() {
    return INFINITE_SCROLL_SIDES.some((side) => this.getStatus(side) === 'loading')
  }

  // -------------------------------------------------------------------------------------------
  // Loads

  /**
   * The one call path of every load (rows 11, 17, 24, 26, 36); `true` when a load started.
   * `trigger` is the Trigger pressed, which focus leaves for the first new Article.
   */
  loadMore(
    side: InfiniteScrollSide,
    reason: InfiniteScrollLoadReason,
    event?: Event,
    trigger?: Element,
  ): boolean {
    const params = this.getParams()
    const runtime = this.sides[side]
    if (
      runtime.calling ||
      !shouldInfiniteScrollLoad({
        status: this.getStatus(side),
        mode: params.mode,
        paused: this.isPaused(side),
        disabled: params.disabled,
        reason,
      })
    ) {
      return false
    }
    const abort = new AbortController()
    const details = createChangeEventDetails(reason, event, trigger, {
      side,
      signal: abort.signal,
    }) as InfiniteScrollLoadDetails
    const articlesBefore = new Set(this.articles.keys())
    const countBefore = this.getCount()
    const boundary = this.getOrdered().at(side === 'start' ? 0 : -1) ?? null
    if (side === 'start') this.recordStart()
    let result
    try {
      result = params.onLoadMore?.(details)
    } catch (error) {
      if (side === 'start') this.clearStartRecord()
      throw error
    }
    if (details.isCanceled) {
      if (side === 'start') this.clearStartRecord()
      return false
    }
    runtime.abort?.abort()
    runtime.abort = abort
    runtime.calling = true
    runtime.promiseError = false
    runtime.silenced = false
    runtime.started = true
    runtime.countAtLoad = countBefore
    runtime.boundary = boundary
    runtime.edge.update(Number.NEGATIVE_INFINITY)
    if (isInfiniteScrollAutomaticReason(reason)) {
      runtime.autoLoads += 1
    }
    runtime.pressed =
      reason === 'trigger-press' && trigger ? { trigger, articles: articlesBefore } : null
    if (isThenable(result)) {
      runtime.pending = true
      const settle = (failed: boolean) => {
        if (abort.signal.aborted || runtime.abort !== abort || !this.mounted) {
          return
        }
        runtime.pending = false
        runtime.promiseError = failed
        this.notify()
      }
      result.then(
        () => settle(false),
        () => settle(true),
      )
    }
    this.notify()
    return true
  }

  /** `actionsRef.reset()`: aborts, clears the derived errors, the cap and the arming. */
  reset() {
    INFINITE_SCROLL_SIDES.forEach((side) => {
      const runtime = this.sides[side]
      runtime.abort?.abort()
      runtime.abort = null
      runtime.pending = false
      runtime.promiseError = false
      runtime.autoLoads = 0
      runtime.calling = false
      runtime.pressed = null
      runtime.started = false
      runtime.silenced = true
      runtime.loadingTimeout.clear()
      runtime.edge.reset()
    })
    this.clearStartRecord()
    this.notify()
    this.focusFrame.request(() => {
      INFINITE_SCROLL_SIDES.forEach((side) => this.checkSide(side))
    })
  }

  // -------------------------------------------------------------------------------------------
  // The edge: observers, distance, arming

  private getObserverRoot(sentinel: HTMLElement): HTMLElement | null {
    const doc = ownerDocument(sentinel)
    const axis = this.getParams().orientation === 'vertical' ? 'vertical' : 'horizontal'
    const scroller = findScrollableAncestor(sentinel.parentElement, doc.documentElement, axis, true)
    if (!scroller || scroller === doc.scrollingElement || scroller === doc.documentElement) {
      return null
    }
    return scroller
  }

  private observe(side: InfiniteScrollSide) {
    const runtime = this.sides[side]
    const sentinel = runtime.sentinel
    const { threshold, orientation } = this.getParams()
    if (runtime.edgeThreshold !== threshold) {
      runtime.edge = createEdgeTrigger(threshold)
      runtime.edgeThreshold = threshold
    }
    const key = sentinel ? `${threshold}|${orientation}` : ''
    if (runtime.observer && runtime.observerKey === key) {
      return
    }
    runtime.observer?.disconnect()
    runtime.observer = null
    runtime.observerKey = ''
    if (!sentinel) {
      return
    }
    const Observer = ownerWindow(sentinel).IntersectionObserver
    if (typeof Observer !== 'function') {
      return
    }
    runtime.observer = new Observer(() => this.checkSide(side), {
      root: this.getObserverRoot(sentinel),
      rootMargin: getInfiniteScrollRootMargin(orientation, threshold),
    })
    runtime.observerKey = key
    runtime.observer.observe(sentinel)
  }

  private getScrollerRect(scroller: HTMLElement | null, sentinel: HTMLElement): InfiniteScrollRect {
    if (scroller) {
      return scroller.getBoundingClientRect()
    }
    const doc = ownerDocument(sentinel)
    const win = ownerWindow(sentinel)
    const html = doc.documentElement
    return {
      top: 0,
      left: 0,
      bottom: html.clientHeight || win.innerHeight,
      right: html.clientWidth || win.innerWidth,
    }
  }

  private isRtl(element: HTMLElement) {
    return ownerWindow(element).getComputedStyle(element).direction === 'rtl'
  }

  /** How far a side's Sentinel is beyond its scroller's visible edge, `null` without one. */
  private measure(side: InfiniteScrollSide) {
    const sentinel = this.sides[side].sentinel
    if (!sentinel || !sentinel.isConnected) {
      return null
    }
    const scroller = this.getObserverRoot(sentinel)
    return getInfiniteScrollEdgeDistance({
      side,
      orientation: this.getParams().orientation,
      rtl: this.isRtl(scroller ?? sentinel),
      sentinel: sentinel.getBoundingClientRect(),
      scroller: this.getScrollerRect(scroller, sentinel),
    })
  }

  /** Reads a side's distance and loads it once per arrival when it may (rows 17, 19). */
  private checkSide(side: InfiniteScrollSide) {
    if (!this.mounted) {
      return
    }
    const distance = this.measure(side)
    if (distance == null) {
      return
    }
    const params = this.getParams()
    const runtime = this.sides[side]
    const eligible =
      !runtime.calling &&
      shouldInfiniteScrollLoad({
        status: this.getStatus(side),
        mode: params.mode,
        paused: this.isPaused(side),
        disabled: params.disabled,
        reason: 'scroll',
      })
    if (!eligible) {
      if (distance > params.threshold) {
        runtime.edge.update(distance)
      }
      return
    }
    if (runtime.edge.update(distance)) {
      this.loadMore(side, 'scroll')
    }
  }

  // -------------------------------------------------------------------------------------------
  // Registration

  registerFeed(element: HTMLElement) {
    this.feed = element
    return () => {
      if (this.feed === element) {
        this.feed = null
      }
    }
  }

  registerSentinel(side: InfiniteScrollSide, element: HTMLElement) {
    const runtime = this.sides[side]
    runtime.sentinel = element
    runtime.observerKey = ''
    this.observe(side)
    return () => {
      if (runtime.sentinel === element) {
        runtime.sentinel = null
        runtime.observer?.disconnect()
        runtime.observer = null
        runtime.observerKey = ''
      }
    }
  }

  registerTrigger(side: InfiniteScrollSide, element: HTMLElement) {
    const runtime = this.sides[side]
    runtime.triggers.add(element)
    return () => {
      runtime.triggers.delete(element)
      if (this.mounted && activeElement(ownerDocument(element)) === element) {
        this.pendingTriggerFocus = side
      }
    }
  }

  registerArticle(element: HTMLElement, getIndex: () => number | undefined) {
    const wasEmpty = this.articles.size === 0
    this.articles.set(element, getIndex)
    this.ordered = null
    this.syncArticle(element)
    this.scheduleSync()
    if (wasEmpty) {
      this.notify()
    }
    return () => {
      this.articles.delete(element)
      this.ordered = null
      if (this.current === element) {
        this.current = null
      }
      if (this.focusedArticle === element) {
        this.focusedArticle = null
      }
      this.scheduleSync()
      if (this.articles.size === 0 && this.mounted) {
        this.notify()
      }
    }
  }

  // -------------------------------------------------------------------------------------------
  // Articles: index, set size, the Tab stop

  private getOrdered() {
    if (!this.ordered) {
      this.ordered = Array.from(this.articles.keys())
        .filter((element) => element.isConnected)
        .sort(byDocumentOrder)
    }
    return this.ordered
  }

  getArticleIndex(element: HTMLElement) {
    const index = this.articles.get(element)?.()
    return index ?? this.getOrdered().indexOf(element)
  }

  private getTabStop() {
    if (this.current && this.articles.has(this.current) && this.current.isConnected) {
      return this.current
    }
    return this.getOrdered()[0] ?? null
  }

  private getSetSize() {
    const { totalCount, itemCount } = this.getParams()
    return getInfiniteScrollSetSize({ totalCount, itemCount, mounted: this.articles.size })
  }

  /** Writes what render cannot know: the DOM-order index, the mounted count and the Tab stop. */
  syncArticle(element: HTMLElement, stop = this.getTabStop(), setSize = this.getSetSize()) {
    const index = this.getArticleIndex(element)
    if (index >= 0) {
      setAttribute(element, 'data-index', String(index))
      setAttribute(element, 'aria-posinset', String(index + 1))
    }
    setAttribute(element, 'aria-setsize', String(setSize))
    setAttribute(element, 'tabindex', element === stop ? '0' : '-1')
  }

  private syncArticles() {
    this.ordered = null
    const stop = this.getTabStop()
    const setSize = this.getSetSize()
    this.articles.forEach((_, element) => this.syncArticle(element, stop, setSize))
  }

  private scheduleSync() {
    if (this.syncScheduled.value) {
      return
    }
    this.syncScheduled.value = true
    queueMicrotask(() => {
      this.syncScheduled.value = false
      this.syncArticles()
    })
  }

  /** The Article of this Root that holds `target`, walking up to the Feed. */
  private findArticle(target: EventTarget | null): HTMLElement | null {
    let node = target as Element | null
    while (node && node !== this.feed) {
      if (this.articles.has(node as HTMLElement)) {
        return node as HTMLElement
      }
      node = node.parentElement
    }
    return null
  }

  private findArticleAt(index: number) {
    return this.getOrdered().find((element) => this.getArticleIndex(element) === index) ?? null
  }

  private getVirtualizer(): VirtualizerHandle | null {
    const feed = this.feed
    if (!feed) {
      return null
    }
    for (const child of Array.from(feed.children)) {
      const handle = findVirtualizerHandle(child, feed)
      if (handle) {
        return handle
      }
    }
    const first = this.getOrdered()[0]
    return first ? findVirtualizerHandle(first, feed) : null
  }

  /** Focuses the Article at `index`, scrolling a Virtualizer to it when it is not mounted. */
  private focusIndex(index: number) {
    const element = this.findArticleAt(index)
    if (element) {
      element.focus()
      return
    }
    const handle = this.getVirtualizer()
    if (!handle) {
      return
    }
    handle.scrollToIndex(index, { align: 'auto' })
    let retries = 1
    const attempt = () => {
      this.ordered = null
      const target = this.findArticleAt(index)
      if (target) {
        target.focus()
      } else if (retries > 0) {
        retries -= 1
        this.focusFrame.request(attempt)
      }
    }
    this.focusFrame.request(attempt)
  }

  // -------------------------------------------------------------------------------------------
  // The Feed: focus and keys

  getFeedProps(): Props {
    return {
      onFocus: (event: FocusEvent) => this.handleFocusIn(event),
      onBlur: (event: FocusEvent) => this.handleFocusOut(event),
      onKeyDown: (event: KeyboardEvent) => this.handleKeyDown(event),
    }
  }

  private handleFocusIn(event: FocusEvent) {
    const native = toNativeEvent(event) as FocusEvent
    const article = this.findArticle(getTarget(native))
    if (!article) {
      return
    }
    if (this.current !== article) {
      this.current = article
      this.syncArticles()
    }
    if (this.focusedArticle === article) {
      return
    }
    this.focusedArticle = article
    const index = this.getArticleIndex(article)
    const count = this.getCount()
    INFINITE_SCROLL_SIDES.forEach((side) => {
      if (isInfiniteScrollFocusEdge(index, count, side)) {
        this.loadMore(side, 'focus-in', native)
      }
    })
  }

  private handleFocusOut(event: FocusEvent) {
    const native = toNativeEvent(event) as FocusEvent
    const next = native.relatedTarget as Element | null
    if (!next || !this.feed || !contains(this.feed, next)) {
      this.focusedArticle = null
    }
  }

  private handleKeyDown(event: KeyboardEvent) {
    const native = toNativeEvent(event) as KeyboardEvent
    if (native.defaultPrevented) {
      return
    }
    const target = getTarget(native)
    const article = this.findArticle(target)
    if (!article || isEditableTarget(target, article)) {
      return
    }
    const params = this.getParams()
    const side = (which: InfiniteScrollSide) => ({
      status: this.getStatus(which),
      automatic: params.mode === 'auto' && !this.isPaused(which) && !params.disabled,
      hasTrigger: this.getTrigger(which) != null,
    })
    const action = getInfiniteScrollKeyAction({
      key: native.key,
      ctrlKey: native.ctrlKey,
      altKey: native.altKey,
      metaKey: native.metaKey,
      shiftKey: native.shiftKey,
      index: this.getArticleIndex(article),
      count: this.getCount(),
      sides: { start: side('start'), end: side('end') },
    })
    if (!action) {
      return
    }
    if (action.type === 'after' || action.type === 'before') {
      const near = this.getTabbableOutsideFeed(article, action.type === 'after' ? 1 : -1)
      if (!near) {
        return
      }
      native.preventDefault()
      near.focus()
      return
    }
    native.preventDefault()
    if (action.type === 'focus') {
      this.focusIndex(action.index)
    } else if (action.type === 'load') {
      this.loadMore(action.side, 'keyboard', native)
    } else if (action.type === 'trigger') {
      this.getTrigger(action.side)?.focus()
    }
  }

  private getTabbableOutsideFeed(article: HTMLElement, direction: 1 | -1) {
    const feed = this.feed
    if (!feed) {
      return null
    }
    const near = getTabbableNearElement(article, direction, feed) as HTMLElement | null
    if (!near || contains(feed, near)) {
      return null
    }
    const position = feed.compareDocumentPosition(near)
    const expected =
      direction === 1 ? Node.DOCUMENT_POSITION_FOLLOWING : Node.DOCUMENT_POSITION_PRECEDING
    return position & expected ? near : null
  }

  private getTrigger(side: InfiniteScrollSide) {
    return (
      Array.from(this.sides[side].triggers)
        .filter((element) => element.isConnected)
        .sort(byDocumentOrder)[0] ?? null
    )
  }

  /** The Trigger's press: loads its side now, a retry after an error. */
  pressTrigger(side: InfiniteScrollSide, event: Event, trigger: Element) {
    this.loadMore(side, 'trigger-press', toNativeEvent(event), trigger)
  }

  // -------------------------------------------------------------------------------------------
  // The start side: the reading position across a prepend (row 31)

  private recordStart() {
    this.clearStartRecord()
    const feed = this.feed
    const ordered = this.getOrdered()
    const first = ordered[0]
    if (!feed || !first || findVirtualizerHandle(first, feed)) return

    const sentinel = this.sides.start.sentinel
    const scroller = sentinel ? this.getObserverRoot(sentinel) : null
    const vertical = this.getParams().orientation === 'vertical'
    const space = { scroller, vertical, rtl: !vertical && this.isRtl(scroller ?? first) }
    const record = recordScrollAnchor(ordered, space, this.getScrollerRect(scroller, first))
    if (!record) return

    // A render can reapply the scroller's authored style. Exclude the feed as well.
    const restore = vertical && scroller ? suspendScrollAnchoring(scroller) : undefined
    const restoreFeed = restore && suspendScrollAnchoring(feed)
    const target: EventTarget = scroller ?? ownerWindow(first)
    const onScroll = () => refreshScrollAnchor(record, space)
    target.addEventListener('scroll', onScroll, { passive: true })
    this.correctStart = () => correctScrollAnchor(record, space)
    this.startScrollCleanup = () => {
      target.removeEventListener('scroll', onScroll)
      restoreFeed?.()
      restore?.()
    }
  }

  private clearStartRecord() {
    this.startFrame.cancel()
    this.startScrollCleanup?.()
    this.startScrollCleanup = null
    this.correctStart = null
  }

  // -------------------------------------------------------------------------------------------
  // After a render

  /** Called by the adapter after every render of the Root. */
  afterRender() {
    const count = this.getCount()
    const grew = this.lastCount >= 0 && count > this.lastCount
    this.lastCount = count
    this.syncArticles()
    INFINITE_SCROLL_SIDES.forEach((side) => {
      const runtime = this.sides[side]
      runtime.calling = false
      if (grew) {
        runtime.edge.reset()
      }
      this.observe(side)
    })
    this.correctStart?.()
    INFINITE_SCROLL_SIDES.forEach((side) => this.afterSideRender(side, count))
    if (this.pendingTriggerFocus) {
      const side = this.pendingTriggerFocus
      this.pendingTriggerFocus = null
      const ordered = this.getOrdered()
      const target = side === 'end' ? ordered[ordered.length - 1] : ordered[0]
      const doc = target ? ownerDocument(target) : null
      const active = doc ? activeElement(doc) : null
      if (target && (!active || active === doc!.body)) {
        target.focus()
      }
    }
    this.scheduleCheck()
  }

  private afterSideRender(side: InfiniteScrollSide, count: number) {
    const runtime = this.sides[side]
    const status = this.getStatus(side)
    const previous = runtime.status
    runtime.status = status
    if (previous === null) {
      return
    }
    const labels = this.getLabels()
    if (status === 'loading') {
      // A controlled loading flag can arrive one render after the request, before the frame.
      if (side === 'start') this.startFrame.cancel()
      if (previous !== 'loading') {
        if (!runtime.started) {
          runtime.countAtLoad = count
          runtime.boundary = this.getOrdered().at(side === 'start' ? 0 : -1) ?? null
          runtime.silenced = false
        }
        runtime.loadingTimeout.start(INFINITE_SCROLL_LOADING_STATUS_DELAY, () => {
          if (this.mounted && this.getStatus(side) === 'loading') {
            this.status.announce(getInfiniteScrollAnnouncement('loading', labels, {}))
          }
        })
      }
      return
    }
    if (previous !== 'loading' && !runtime.started) {
      if (status === 'error' && previous !== 'error') {
        this.status.announce(getInfiniteScrollAnnouncement('error', labels, {}))
      }
      return
    }
    runtime.started = false
    runtime.loadingTimeout.clear()
    const ordered = this.getOrdered()
    const index = runtime.boundary ? ordered.indexOf(runtime.boundary) : -1
    runtime.boundary = null
    const candidates =
      index < 0 ? ordered : side === 'start' ? ordered.slice(0, index) : ordered.slice(index + 1)
    const growth = Math.max(0, count - runtime.countAtLoad)
    const added =
      count === ordered.length && index >= 0 ? Math.min(growth, candidates.length) : growth
    const otherSide = side === 'start' ? 'end' : 'start'
    const other = this.sides[otherSide]
    if (added && this.getStatus(otherSide) === 'loading') {
      other.countAtLoad = count
      other.boundary = ordered.at(otherSide === 'start' ? 0 : -1) ?? null
    }
    const pressed = runtime.pressed
    runtime.pressed = null
    if (!runtime.pending) {
      runtime.abort = null
    }
    if (side === 'start') {
      this.startFrame.request(() => {
        this.correctStart?.()
        this.clearStartRecord()
      })
    }
    if (runtime.silenced) {
      runtime.silenced = false
      return
    }
    if (status === 'error') {
      this.status.announce(getInfiniteScrollAnnouncement('error', labels, {}))
    } else if (status === 'ended' && labels.end !== '') {
      this.status.announce(getInfiniteScrollAnnouncement('end', labels, {}))
    } else if (added > 0) {
      this.status.announce(getInfiniteScrollAnnouncement('loaded', labels, { count: added }))
    }
    if (pressed && added > 0) {
      const doc = ownerDocument(pressed.trigger)
      if (activeElement(doc) === pressed.trigger) {
        const fresh =
          count === ordered.length
            ? ordered[side === 'start' ? 0 : count - added]
            : candidates.find((element) => !pressed.articles.has(element))
        fresh?.focus()
      }
    }
    runtime.recheckFrame.request(() => this.checkSide(side))
  }

  // -------------------------------------------------------------------------------------------
  // Development warnings (row 49)

  private scheduleCheck() {
    if (process.env.NODE_ENV === 'production') {
      return
    }
    this.checkTimeout.start(0, () => {
      if (this.mounted) {
        this.checkParts()
      }
    })
  }

  private checkParts() {
    const params = this.getParams()
    const feed = this.feed
    const sentinels = INFINITE_SCROLL_SIDES.map((side) => this.sides[side].sentinel).filter(
      (element): element is HTMLElement => element != null && element.isConnected,
    )
    if (feed) {
      for (const child of Array.from(feed.children)) {
        const role = child.getAttribute('role')
        if (
          this.articles.has(child as HTMLElement) ||
          sentinels.includes(child as HTMLElement) ||
          role === 'presentation' ||
          role === 'none' ||
          findVirtualizerHandle(child, feed)
        ) {
          continue
        }
        this.warnOnce('child', INFINITE_SCROLL_FEED_CHILD_WARNING)
      }
      INFINITE_SCROLL_SIDES.forEach((side) => {
        const sentinel = this.sides[side].sentinel
        if (!sentinel || !sentinel.isConnected) {
          return
        }
        if (contains(feed, sentinel)) {
          this.warnOnce('inside', INFINITE_SCROLL_SENTINEL_IN_FEED_WARNING)
        } else if (
          side === 'end' &&
          sentinel.compareDocumentPosition(feed) & Node.DOCUMENT_POSITION_FOLLOWING
        ) {
          this.warnOnce('before', INFINITE_SCROLL_END_SENTINEL_BEFORE_WARNING)
        }
      })
      const handle = this.getVirtualizer()
      if (handle) {
        if (params.itemCount === undefined) {
          this.warnOnce('count', INFINITE_SCROLL_VIRTUALIZER_COUNT_WARNING)
        }
        const scroller = handle.getScrollElement()
        if (scroller && (scroller === feed || contains(feed, scroller))) {
          this.warnOnce('scroller', INFINITE_SCROLL_VIRTUALIZER_SCROLLER_WARNING)
        }
      }
    }
    this.articles.forEach((_, element) => {
      if (
        element.isConnected &&
        !element.getAttribute('aria-label') &&
        !element.getAttribute('aria-labelledby')
      ) {
        this.warnOnce('label', INFINITE_SCROLL_UNLABELED_ARTICLE_WARNING)
      }
    })
    INFINITE_SCROLL_SIDES.forEach((side) => {
      const runtime = this.sides[side]
      if (
        params.sides[side].hasMore &&
        !runtime.sentinel?.isConnected &&
        this.getTrigger(side) == null
      ) {
        this.warnOnce(`edge:${side}`, getInfiniteScrollNoEdgeWarning(side))
      }
      runtime.triggers.forEach((element) => {
        if (
          element.isConnected &&
          !element.getAttribute('aria-label') &&
          !element.getAttribute('aria-labelledby') &&
          !element.textContent?.trim()
        ) {
          this.warnOnce('trigger', INFINITE_SCROLL_UNNAMED_TRIGGER_WARNING)
        }
      })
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

// ---------------------------------------------------------------------------------------------
// The primitive
// ---------------------------------------------------------------------------------------------
type ActionsRef =
  | ((actions: InfiniteScrollActions | null) => void)
  | { current: InfiniteScrollActions | null }
  | null
  | undefined

const infiniteScrollOptions = /* @__PURE__ */ defineOptions({
  onLoadMore: /* @__PURE__ */ opt.callback<(details: InfiniteScrollLoadDetails) => unknown>({
    doc: 'Called when a side should load more.',
  }),
  hasMore: /* @__PURE__ */ opt.boolean({
    default: true,
    doc: 'Whether the end side has more to load.',
  }),
  loading: /* @__PURE__ */ opt.value<boolean | undefined>({
    doc: 'Whether the end side is loading; derived from the promise `onLoadMore` returns when omitted.',
  }),
  error: /* @__PURE__ */ opt.value<boolean | undefined>({
    doc: "Whether the end side's last load failed; derived from the promise when omitted.",
  }),
  hasMoreStart: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the start side has more to load.',
  }),
  loadingStart: /* @__PURE__ */ opt.value<boolean | undefined>({
    doc: 'Whether the start side is loading.',
  }),
  errorStart: /* @__PURE__ */ opt.value<boolean | undefined>({
    doc: "Whether the start side's last load failed.",
  }),
  mode: /* @__PURE__ */ opt.enum(['auto', 'manual'] as const, {
    default: 'auto',
    doc: 'Whether a side loads when the user nears it or only from a Trigger.',
  }),
  threshold: /* @__PURE__ */ opt.number({
    default: 300,
    doc: "How close, in px, a Sentinel comes to the scroller's visible edge before its side loads.",
  }),
  maxAutoLoads: /* @__PURE__ */ opt.number({
    default: Infinity,
    doc: 'The automatic loads per side after which the side loads only from its Trigger.',
  }),
  itemCount: /* @__PURE__ */ opt.number({ doc: 'The number of loaded items.' }),
  totalCount: /* @__PURE__ */ opt.number({ doc: 'The number of items there are in all.' }),
  orientation: /* @__PURE__ */ opt.enum(['vertical', 'horizontal'] as const, {
    default: 'vertical',
    doc: 'The axis the content scrolls along.',
  }),
  disabled: /* @__PURE__ */ opt.boolean({ default: false, doc: 'Whether no load starts.' }),
  labels: /* @__PURE__ */ opt.value<Partial<InfiniteScrollLabels>>({
    doc: 'The texts of the status messages.',
  }),
  actionsRef: /* @__PURE__ */ opt.value<ActionsRef>({
    doc: 'A ref to imperative actions: `loadMore(side)` and `reset()`.',
  }),
})

export type InfiniteScrollOptions = ResolvedOptions<typeof infiniteScrollOptions>

export interface InfiniteScrollBox {
  controller: InfiniteScrollController | undefined
  options: () => InfiniteScrollOptions
  live: boolean
}

/** The instance's state, as the attributes read it. */
export interface InfiniteScrollView {
  /** The controller's snapshot once the Root is bound; `null` before (the server). */
  readonly snapshot: InfiniteScrollSnapshot | null
  readonly box: InfiniteScrollBox
}

function paramsOf(options: InfiniteScrollOptions): InfiniteScrollControllerParams {
  return {
    onLoadMore: options.onLoadMore,
    sides: {
      start: {
        hasMore: options.hasMoreStart,
        loading: options.loadingStart,
        error: options.errorStart,
      },
      end: { hasMore: options.hasMore, loading: options.loading, error: options.error },
    },
    mode: options.mode,
    threshold: options.threshold,
    maxAutoLoads: options.maxAutoLoads,
    itemCount: options.itemCount,
    totalCount: options.totalCount,
    orientation: options.orientation,
    disabled: options.disabled,
    labels: options.labels,
  }
}

/** The instance's controller, made with its state so the server renders its first state too. */
function controllerOf(state: InfiniteScrollView, options: InfiniteScrollOptions) {
  const { box } = state
  if (!box.live) box.options = () => options
  box.controller ??= new InfiniteScrollController(() => paramsOf(box.options()))
  return box.controller
}

const snapshotOf = (state: InfiniteScrollView, options: InfiniteScrollOptions) =>
  state.snapshot ?? controllerOf(state, options).getSnapshot()

/** A side's state from the options and the snapshot: what each part of that side renders. */
export function getInfiniteScrollPartSide(
  state: InfiniteScrollView,
  options: InfiniteScrollOptions,
  side: InfiniteScrollSide,
): InfiniteScrollSideState {
  const own = snapshotOf(state, options)[side]
  const start = side === 'start'
  const status = getInfiniteScrollSideStatus({
    hasMore: start ? options.hasMoreStart : options.hasMore,
    loading: (start ? options.loadingStart : options.loading) ?? own.pending,
    error: (start ? options.errorStart : options.error) ?? own.error,
  })
  return {
    status,
    loading: status === 'loading',
    paused: options.mode === 'manual' || own.autoLoads >= options.maxAutoLoads,
    disabled: options.disabled,
  }
}

const isLoading = (state: InfiniteScrollView, options: InfiniteScrollOptions) =>
  INFINITE_SCROLL_SIDES.some((side) => getInfiniteScrollPartSide(state, options, side).loading)

const isEmpty = (state: InfiniteScrollView, options: InfiniteScrollOptions) =>
  (options.itemCount ?? controllerOf(state, options).getCount()) === 0 && !isLoading(state, options)

export interface InfiniteScrollApi {
  readonly controller: InfiniteScrollController
  /** Mounts the controller on the Root's element and assigns `actionsRef`; returns the undo. */
  attachRoot(element: Element): () => void
  /** Called by the renderer after every commit of the Root, its parts' first. */
  afterRender(): void
  /** Calls `fn` once, as soon as the side `getSide` returns has ended; returns the undo. */
  whenEnded(getSide: () => InfiniteScrollSide, fn: () => void): () => void
}

const setRef = (ref: ActionsRef, value: InfiniteScrollActions | null) => {
  if (typeof ref === 'function') ref(value)
  else if (ref) ref.current = value
}

function createApi(context: Context<any, any>): InfiniteScrollApi {
  const state = context.state as InfiniteScrollView
  const controller = controllerOf(state, context.options as InfiniteScrollOptions)
  state.box.options = () => context.options as InfiniteScrollOptions
  state.box.live = true
  const actions: InfiniteScrollActions = {
    loadMore: (side = 'end') => {
      controller.loadMore(side, 'imperative-action')
    },
    reset: () => controller.reset(),
  }
  return {
    controller,
    attachRoot(element) {
      const stop = controller.subscribe(() => context.set('snapshot', controller.getSnapshot()))
      controller.mount(element as HTMLElement)
      context.set('snapshot', controller.getSnapshot())
      let ref = (context.options as InfiniteScrollOptions).actionsRef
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
    whenEnded(getSide, fn) {
      let done = false
      const stop = context.instance.watch((tracker) => {
        const { state: view, options } = context.instance.view(tracker)
        const side = getInfiniteScrollPartSide(
          view as InfiniteScrollView,
          options as InfiniteScrollOptions,
          getSide(),
        )
        if (done || side.status !== 'ended') return
        done = true
        fn()
      })
      return () => {
        done = true
        stop()
      }
    },
  }
}

const apiOf = (part: { api: unknown }) => part.api as InfiniteScrollApi
const flag = (value: boolean) => (value ? '' : undefined)

interface SideProps {
  side: InfiniteScrollSide
}

/** A part's `side`; the props a binding sees are the renderer's, without the slot's default. */
const sideIn = (props: object): InfiniteScrollSide => (props as Partial<SideProps>).side ?? 'end'

const sideOf = (state: InfiniteScrollView, options: InfiniteScrollOptions, props: object) =>
  getInfiniteScrollPartSide(state, options, sideIn(props))

/** The part's key: a side has any number of Sentinels, Triggers and state parts, and Articles. */
const keyProp = () => /* @__PURE__ */ opt.value<string>({ internal: true })

const sideProp = (fallback: InfiniteScrollSide) =>
  /* @__PURE__ */ opt.enum(['start', 'end'] as const, {
    default: fallback,
    doc: 'The side the part shows; a Sentinel gives its own to the parts inside it.',
  })

/** Loading, Error and End: present while their side has that status. */
const statusPart = (status: InfiniteScrollSideStatus) => ({
  props: { key: keyProp(), side: sideProp('end') },
  attrs: {
    'data-side': (_: unknown, __: unknown, props: object) => (props as SideProps).side,
  },
  present: (state: InfiniteScrollView, options: InfiniteScrollOptions, props: object) =>
    sideOf(state, options, props).status === status,
  // Mounted and unmounted with the status, with no enter or exit styles.
  instant: true,
  state: (_: unknown, __: unknown, props: object) => ({ side: (props as SideProps).side }),
})

const STATUS_ATTRS = /* @__PURE__ */ (() => {
  const props = new LiveStatus().getStatusProps()
  return {
    role: String(props.role),
    'aria-live': String(props['aria-live']),
    'aria-atomic': String(props['aria-atomic']),
    style: styleToString(props.style as Record<string, unknown>),
  }
})()

/**
 * Infinite Scroll as a primitive (01 · The primitive): a Root holding the Feed of Articles, a
 * Sentinel per side whose nearing loads it, the Trigger that loads a side on press, the Loading,
 * Error and End parts of a side, and the status region the renderer renders as the Root's last
 * child. `InfiniteScrollController` is its runtime, one per instance, made with the state so the
 * server renders its first state; it is mounted while the Root is bound, its snapshot is the
 * `snapshot` state key from then on, and the renderer calls `afterRender()` after every commit of
 * the Root.
 */
export const infiniteScrollPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'infinite-scroll',
  options: infiniteScrollOptions,
  uses: [
    /* @__PURE__ */ pressable({
      slot: 'trigger',
      disabled: (state: InfiniteScrollView, options: InfiniteScrollOptions, props: object) => {
        const side = sideOf(state, options, props)
        return side.loading || options.disabled
      },
      native: (_: unknown, props: { nativeButton?: boolean }) => props.nativeButton ?? true,
      focusableWhenDisabled: (_: unknown, props: { focusableWhenDisabled?: boolean }) =>
        props.focusableWhenDisabled ?? true,
    }),
  ],
  state: () => ({
    snapshot: null as InfiniteScrollSnapshot | null,
    box: { controller: undefined, options: () => ({}), live: false } as InfiniteScrollBox,
  }),
  api: (context) => createApi(context as never),
  slots: (slot) => ({
    root: slot({
      attrs: {
        'data-loading': (state, options) => flag(isLoading(state, options)),
        'data-empty': (state, options) => flag(isEmpty(state, options)),
        'data-disabled': (_, options) => flag(options.disabled),
      },
      bind: (el, part) => apiOf(part).attachRoot(el),
      state: (state, options) => ({
        loading: isLoading(state, options),
        empty: isEmpty(state, options),
        disabled: options.disabled,
      }),
    }),
    feed: slot({
      attrs: {
        role: 'feed',
        'aria-busy': (state, options) => (isLoading(state, options) ? 'true' : undefined),
        'data-loading': (state, options) => flag(isLoading(state, options)),
      },
      on: {
        focusin: (event, part) => apiOf(part).controller.getFeedProps().onFocus(event),
        focusout: (event, part) => apiOf(part).controller.getFeedProps().onBlur(event),
        keydown: (event, part) => apiOf(part).controller.getFeedProps().onKeyDown(event),
      },
      bind: (el, part) => apiOf(part).controller.registerFeed(el as HTMLElement),
      state: (state, options) => ({ loading: isLoading(state, options) }),
    }),
    article: slot({
      props: {
        key: keyProp(),
        index: /* @__PURE__ */ opt.number({
          doc: "The Article's index in the whole list, when not every item is mounted.",
        }),
      },
      attrs: {
        'aria-posinset': (_, __, props) =>
          props.index == null ? undefined : String(props.index + 1),
        'aria-setsize': (_, options) => {
          const size = options.totalCount ?? options.itemCount
          return size == null ? undefined : String(size)
        },
        'data-index': (_, __, props) => (props.index == null ? undefined : String(props.index)),
        // Until the Feed knows the order, the first Article is the Tab stop and the others take focus from the keys.
        tabindex: (_, __, props) => (props.index === 0 ? '0' : '-1'),
      },
      bind: (el, part) => {
        const { controller } = apiOf(part)
        const element = el as HTMLElement
        const stop = controller.registerArticle(element, () => part.props.index)
        const stopProps = part.watchProps?.(() => controller.syncArticle(element))
        return () => {
          stopProps?.()
          stop()
        }
      },
      state: (_, __, props) => ({ index: props.index }),
    }),
    sentinel: slot({
      props: { key: keyProp(), side: sideProp('end') },
      attrs: {
        'data-side': (_, __, props) => props.side,
        'data-status': (state, options, props) => sideOf(state, options, props).status,
        'data-paused': (state, options, props) => flag(sideOf(state, options, props).paused),
      },
      bind: (el, part) => {
        const { controller } = apiOf(part)
        let side = sideIn(part.props)
        let stop = controller.registerSentinel(side, el as HTMLElement)
        const stopProps = part.watchProps?.(() => {
          if (sideIn(part.props) === side) return
          stop()
          side = sideIn(part.props)
          stop = controller.registerSentinel(side, el as HTMLElement)
        })
        return () => {
          stopProps?.()
          stop()
        }
      },
      state: (state, options, props) => {
        const { status, paused } = sideOf(state, options, props)
        return { side: props.side, status, paused }
      },
    }),
    trigger: slot({
      props: {
        key: keyProp(),
        side: sideProp('end'),
        nativeButton: /* @__PURE__ */ opt.boolean({
          default: true,
          doc: 'Whether the component renders a native `<button>` element.',
        }),
        focusableWhenDisabled: /* @__PURE__ */ opt.boolean({
          default: true,
          doc: 'Whether the button stays focusable while its side loads or the Root is disabled.',
        }),
      },
      attrs: {
        // Only while it does nothing, where a focusable native button would say `false`.
        'aria-disabled': (state, options, props) =>
          sideOf(state, options, props).loading || options.disabled ? 'true' : undefined,
        'data-side': (_, __, props) => props.side,
        'data-loading': (state, options, props) => flag(sideOf(state, options, props).loading),
        'data-disabled': (_, options) => flag(options.disabled),
      },
      present: (state, options, props) => sideOf(state, options, props).status !== 'ended',
      instant: true,
      press: ({ el, api, props }, event) =>
        (api as InfiniteScrollApi).controller.pressTrigger(sideIn(props), event, el),
      bind: (el, part) => {
        const api = apiOf(part)
        let side = sideIn(part.props)
        let stop: (() => void) | null = api.controller.registerTrigger(side, el as HTMLElement)
        const release = () => {
          stop?.()
          stop = null
        }
        // Released as its side ends, while a focused Trigger is still in the document: a renderer
        // may take it out before this binding's cleanup runs (Angular).
        const stopEnded = api.whenEnded(() => sideIn(part.props), release)
        const stopProps = part.watchProps?.(() => {
          if (sideIn(part.props) === side || !stop) return
          release()
          side = sideIn(part.props)
          stop = api.controller.registerTrigger(side, el as HTMLElement)
        })
        return () => {
          stopProps?.()
          stopEnded()
          release()
        }
      },
      state: (state, options, props) => {
        const { loading } = sideOf(state, options, props)
        const part = { side: props.side, loading, disabled: options.disabled }
        // Its press handlers wait while the side loads too, as `getButtonProps` held them.
        return Object.assign(part, { [HELD]: loading || options.disabled }) as typeof part
      },
    }),
    loading: slot(statusPart('loading')),
    error: slot(statusPart('error')),
    end: slot(statusPart('ended')),
    status: slot({
      attrs: STATUS_ATTRS,
      bind: (el, part) => {
        const { controller } = apiOf(part)
        controller.setStatusElement(el as HTMLElement)
        return () => controller.setStatusElement(null)
      },
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const infiniteScrollTags = {
  root: 'div',
  feed: 'div',
  article: 'article',
  sentinel: 'div',
  trigger: 'button',
  loading: 'div',
  error: 'div',
  end: 'div',
  status: 'div',
} as const

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const infiniteScrollSamples = {
  itemCount: [undefined, 0, 3],
  totalCount: [undefined, 10],
}

const infiniteScrollSentinel = (side: string): PartNode => ({
  part: 'Sentinel',
  props: { side },
  children: [
    { part: 'Trigger', children: ['Load more'] },
    { part: 'Loading', children: ['Loading'] },
    { part: 'Error', children: ['Failed'] },
    { part: 'End', children: ['The end'] },
  ],
})

export const infiniteScrollTree: PartTree = {
  component: 'InfiniteScroll',
  root: {
    part: 'Root',
    options: true,
    handlers: { onLoadMore: true },
    children: [
      infiniteScrollSentinel('start'),
      {
        part: 'Feed',
        props: { 'aria-label': 'Posts' },
        children: [
          { part: 'Article', when: 'articles', props: { 'aria-label': 'One' }, children: ['One'] },
          { part: 'Article', when: 'articles', props: { 'aria-label': 'Two' }, children: ['Two'] },
          {
            part: 'Article',
            when: 'articles',
            props: { 'aria-label': 'Three', index: 2 },
            children: ['Three'],
          },
        ],
      },
      infiniteScrollSentinel('end'),
    ],
  },
}
