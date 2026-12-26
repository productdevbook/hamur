import {
  REASONS,
  areSplitterValuesEqual,
  createSplitterChangeDetails,
  formatSplitterValueText,
  getRangeLocale,
  getSplitterDragLayout,
  getSplitterExpandSize,
  getSplitterInitialLayout,
  getSplitterKeyDownLayout,
  getSplitterLayoutAtSize,
  getSplitterPanelStyle,
  getSplitterPendingKeys,
  getSplitterRootStyle,
  getSplitterSeparatorOrientation,
  getSplitterSeparatorValues,
  getSplitterSizes,
  getSplitterValue,
  isSplitterPanelCollapsed,
  reconcileSplitterLayout,
  rememberSplitterExpandSizes,
  resizeSplitterPanel,
  resolveSplitterPanelConstraints,
  resolveSplitterPendingLayout,
  resolveSplitterSize,
  roundSplitterSize,
  toggleSplitterPanel,
  validateSplitterLayout,
} from '@hamur/ui-core'
import type {
  Props,
  SplitterChangeEventDetails,
  SplitterChangeReason,
  SplitterChangeSizes,
  SplitterMetrics,
  SplitterOrientation,
  SplitterPanelConstraints,
  SplitterPanelInput,
  SplitterPrimaryPanel,
  SplitterResizeBehavior,
  SplitterSeparatorValues,
  SplitterSize,
  SplitterValue,
} from '@hamur/ui-core'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { contains } from '@hamur/ui-utils/shadowDom'
import { warn } from '@hamur/ui-utils/warn'
import { styleToString } from '@hamur/ui-core/props'
import { definePrimitive, defineOptions, names, opt } from '@hamur/ui-core/primitive/index'
import type {
  Context,
  PartContext,
  ResolvedOptions,
  PartTree,
} from '@hamur/ui-core/primitive/index'
import { Timeout } from './popups/timeout'

/**
 * The DOM glue of Splitter, on core's `splitter` model. The controller measures the space the
 * panels share into core's metrics through a `ResizeObserver` on the Root and the Separators,
 * keeps the layout last requested by the user or the app and reports the layout a container size
 * forces (`container-resize`), reconciles the panel set (`initial`, `missing`), and runs the
 * pointer drag with capture, the keys and the double-click on each Separator. The adapters hold
 * the value and bind the props below.
 */

export interface SplitterSeparatorInput {
  primaryPanel: SplitterPrimaryPanel
  disabled: boolean
}

export interface SplitterControllerParams {
  /** The current value: controlled, or the adapter's state. */
  value: SplitterValue
  defaultValue: SplitterValue | undefined
  /** The Panels' props, in DOM order. */
  panels: readonly SplitterPanelInput[]
  /** The Separators' props, in the order of `setSeparatorElements`. */
  separators: readonly SplitterSeparatorInput[]
  orientation: SplitterOrientation
  rtl: boolean
  disabled: boolean
  step: SplitterSize
  largeStep: SplitterSize
  /** Asks for another value: the adapter calls `onValueChange` and sets it unless canceled. */
  change(value: SplitterValue, details: SplitterChangeEventDetails): void
  /** `onValueCommitted`. */
  commit(value: SplitterValue, details: SplitterChangeEventDetails): void
  /**
   * The first layout of a mount, resolved from the props: the adapter sets it as its value
   * without `onValueChange` (a controlled value stays as the app gives it).
   */
  initialize(value: SplitterValue): void
  /** The Separator a drag runs on, `null` when none does. */
  setDragging(separator: HTMLElement | null): void
  /** Whether the shared space has been measured; pending px default sizes render until then. */
  setMeasured(measured: boolean): void
}

interface DragSession {
  pointerId: number
  element: HTMLElement
  index: number
  /** The pointer position on the axis at the press. */
  start: number
  /** The layout at the press. */
  sizes: number[]
  /** The last value the drag applied. */
  value: SplitterValue | null
}

function sameMetrics(a: SplitterMetrics | null, b: SplitterMetrics | null) {
  if (a === b) {
    return true
  }
  return (
    a != null &&
    b != null &&
    a.size === b.size &&
    a.rootFontSize === b.rootFontSize &&
    a.fontSize === b.fontSize &&
    a.viewportWidth === b.viewportWidth &&
    a.viewportHeight === b.viewportHeight
  )
}

function sameKeys(a: readonly string[], b: readonly string[]) {
  return a.length === b.length && a.every((key, index) => key === b[index])
}

function readFontSize(element: Element) {
  const size = parseFloat(ownerWindow(element).getComputedStyle(element).fontSize)
  return Number.isFinite(size) && size > 0 ? size : 16
}

const DEFAULT_STEP = 1
const DEFAULT_LARGE_STEP = 10

/**
 * Holds the Root, Panel and Separator elements of one Splitter, the measured metrics, the layout
 * last requested and the container size it was requested at, the sizes of panels that left and of
 * panels before they collapsed, and the drag session.
 */
export class SplitterController {
  private root: HTMLElement | null = null
  private panelElements: HTMLElement[] = []
  private separatorElements: HTMLElement[] = []
  private resizeObserver: ResizeObserver | null = null
  private metrics: SplitterMetrics | null = null

  private keys: string[] = []
  /** The value last applied or seen; a different `value` is a new one from the app. */
  private known: SplitterValue | null = null
  private requested: { value: SplitterValue; size: number | null } | null = null
  /**
   * The value the adapter held when the controller reported another one, until it renders that
   * one: a sync in between (a layout effect, a `ResizeObserver` callback) would read it as stale.
   * At another container size the value still held is the app's answer, with the layout before it.
   */
  private stale: {
    value: SplitterValue
    keys: string[]
    size: number | null
    requested: SplitterController['requested']
  } | null = null
  private pendingKeys: string[] = []
  /** Sizes of panels that unmounted, by key. */
  private remembered: SplitterValue = {}
  /** Sizes of panels before they collapsed, by key. */
  private expandSizes: SplitterValue = {}

  private drag: DragSession | null = null
  private dragWindow: Window | null = null

  private connected = false
  private nameTimeout = new Timeout()
  private orderTimeout = new Timeout()

  constructor(private getParams: () => SplitterControllerParams) {}

  // -------------------------------------------------------------------------------------------
  // Elements
  // -------------------------------------------------------------------------------------------

  /**
   * Attaches the listeners to the elements registered so far and to the ones that follow. Call on
   * mount; `dispose()` detaches them and keeps the elements, so a remount can connect again.
   */
  connect() {
    if (this.connected) {
      return
    }
    this.connected = true
    this.separatorElements.forEach((element) => this.listenToSeparator(element, true))
    this.observe()
    this.measure()
  }

  setRootElement(element: HTMLElement | null) {
    if (element === this.root) {
      return
    }
    this.root = element
    this.observe()
    this.measure()
  }

  /** The Panels' elements in DOM order, matching `panels`. */
  setPanelElements(elements: readonly HTMLElement[]) {
    const next = elements.filter(Boolean)
    if (
      next.length === this.panelElements.length &&
      next.every((el, i) => el === this.panelElements[i])
    ) {
      return
    }
    this.panelElements = next
    this.measure()
  }

  /** The Separators' elements in DOM order, matching `separators`. */
  setSeparatorElements(elements: readonly HTMLElement[]) {
    const next = elements.filter(Boolean)
    if (
      next.length === this.separatorElements.length &&
      next.every((el, i) => el === this.separatorElements[i])
    ) {
      return
    }
    this.separatorElements.forEach((element) => this.listenToSeparator(element, false))
    this.separatorElements = next
    next.forEach((element) => this.listenToSeparator(element, true))
    this.observe()
    this.measure()
  }

  private listenToSeparator(element: HTMLElement, on: boolean) {
    if (on && !this.connected) {
      return
    }
    const method = on ? 'addEventListener' : 'removeEventListener'
    element[method]('pointerdown', this.handlePointerDown as EventListener)
    element[method]('pointermove', this.handlePointerMove as EventListener)
    element[method]('pointerup', this.handlePointerEnd as EventListener)
    element[method]('pointercancel', this.handlePointerEnd as EventListener)
    element[method]('lostpointercapture', this.handlePointerEnd as EventListener)
    element[method]('keydown', this.handleKeyDown as EventListener)
    element[method]('dblclick', this.handleDoubleClick as EventListener)
  }

  /** Observes the Root's size and the Separators', which the panels' shared space excludes. */
  private observe() {
    this.resizeObserver?.disconnect()
    const { root } = this
    if (!this.connected || !root) {
      return
    }
    if (!this.resizeObserver) {
      const Observer = ownerWindow(root).ResizeObserver
      if (typeof Observer !== 'function') {
        return
      }
      this.resizeObserver = new Observer(() => this.measure())
    }
    this.resizeObserver.observe(root)
    this.separatorElements.forEach((element) => this.resizeObserver!.observe(element))
  }

  // -------------------------------------------------------------------------------------------
  // Measurement
  // -------------------------------------------------------------------------------------------

  /**
   * The metrics units resolve with: the shared space is the sum of the Panels' sizes on the axis,
   * which is the Root's content box minus the Separators, gaps and margins. `null` without a Root,
   * without Panels or with no size (not laid out, or no layout at all as in jsdom).
   */
  readMetrics(): SplitterMetrics | null {
    const { root } = this
    if (!root || this.panelElements.length === 0) {
      return null
    }
    const vertical = this.getParams().orientation === 'vertical'
    const size = this.panelElements.reduce((total, element) => {
      const rect = element.getBoundingClientRect()
      return total + (vertical ? rect.height : rect.width)
    }, 0)
    if (!(size > 0)) {
      return null
    }
    const win = ownerWindow(root)
    return {
      size,
      rootFontSize: readFontSize(ownerDocument(root).documentElement),
      fontSize: readFontSize(root),
      viewportWidth: win.innerWidth,
      viewportHeight: win.innerHeight,
    }
  }

  /** Measures, and re-resolves the layout when the metrics changed. */
  measure = () => {
    if (!this.connected) {
      return
    }
    const metrics = this.readMetrics()
    if (metrics == null && this.metrics != null) {
      return
    }
    if (sameMetrics(metrics, this.metrics)) {
      return
    }
    const first = this.metrics == null
    this.metrics = metrics
    if (first) {
      this.getParams().setMeasured(true)
    }
    this.sync()
  }

  /** Whether a size has been measured; it stays measured while the container is hidden. */
  isMeasured() {
    return this.metrics != null
  }

  /** The metrics of the last measurement, `null` before one. */
  getMetrics() {
    return this.metrics
  }

  /** The keys of panels whose px `defaultSize` waits for the first measurement. */
  getPendingKeys(): readonly string[] {
    return this.pendingKeys
  }

  getConstraints(): SplitterPanelConstraints[] {
    return this.getParams().panels.map((panel) =>
      resolveSplitterPanelConstraints(panel, this.metrics),
    )
  }

  /** The current layout in the panels' order; a missing size is 0. */
  getSizes(): number[] {
    const params = this.getParams()
    return getSplitterSizes(
      params.panels.map((panel) => panel.key),
      params.value,
    ).map((size) => size ?? 0)
  }

  // -------------------------------------------------------------------------------------------
  // Layout
  // -------------------------------------------------------------------------------------------

  /**
   * After each render: resolves the first layout silently (`initialize`), reconciles a changed
   * panel set (`initial`, `missing`), takes a value the app
   * changed as the new requested layout, resolves pending px default sizes at the first
   * measurement, and reports the layout the current size forces (`container-resize`). None commits.
   */
  sync() {
    const params = this.getParams()
    if (this.drag && !this.getSeparatorValues(this.drag.element)) this.endDrag()
    const { panels, value } = params
    const keys = panels.map((panel) => panel.key)
    const size = this.metrics?.size ?? null
    if (this.stale && value === this.stale.value && sameKeys(keys, this.stale.keys)) {
      if (size === this.stale.size || !this.stale.requested) {
        return
      }
      this.known = value
      this.requested = this.stale.requested
    }
    this.stale = null
    const constraints = this.getConstraints()

    if (this.keys.length === 0 && keys.length > 0) {
      this.syncFirst(keys)
      return
    }

    if (!sameKeys(keys, this.keys) || keys.some((key) => value?.[key] == null)) {
      this.pendingKeys = this.pendingKeys.filter((key) => keys.includes(key))
      const result = reconcileSplitterLayout({
        previousKeys: this.keys,
        panels,
        constraints,
        value,
        defaultValue: params.defaultValue,
        remembered: this.remembered,
        metrics: this.metrics,
      })
      this.keys = keys
      this.remembered = result.remembered
      this.requested = { value: result.value, size }
      if (areSplitterValuesEqual(result.value, value)) {
        this.known = value
      } else {
        this.emit(result.value, result.reason ?? REASONS.initial)
      }
      return
    }

    if (this.known && !areSplitterValuesEqual(value, this.known)) {
      this.requested = { value, size }
    }
    this.known = value
    if (!this.requested) {
      this.requested = { value, size }
    } else if (this.requested.size == null && size != null) {
      this.requested = { ...this.requested, size }
    }

    if (this.metrics && this.pendingKeys.length > 0) {
      const sizes = resolveSplitterPendingLayout({
        panels,
        constraints,
        sizes: this.getSizes(),
        pendingKeys: this.pendingKeys,
        metrics: this.metrics,
      })
      this.pendingKeys = []
      const next = getSplitterValue(keys, sizes, value)
      this.requested = { value: next, size }
      if (!areSplitterValuesEqual(next, value)) {
        this.emit(next, REASONS.containerResize)
      }
      return
    }

    const rendered = getSplitterLayoutAtSize({
      sizes: getSplitterSizes(keys, this.requested.value).map((entry) => entry ?? 0),
      constraints,
      requestedSize: this.requested.size,
      size,
    })
    const next = getSplitterValue(keys, rendered, value)
    if (!areSplitterValuesEqual(next, value)) {
      this.emit(next, REASONS.containerResize)
    }
  }

  /**
   * The first layout: the one the server renders (no metrics, so px sizes wait), set without a
   * report; then, once measured, the layout the container forces, as `container-resize`.
   */
  private syncFirst(keys: string[]) {
    const params = this.getParams()
    const { panels, value } = params
    const metrics = this.metrics
    this.pendingKeys = getSplitterPendingKeys({
      panels,
      value,
      defaultValue: params.defaultValue,
    })
    const result = reconcileSplitterLayout({
      previousKeys: [],
      panels,
      constraints: panels.map((panel) => resolveSplitterPanelConstraints(panel, null)),
      value,
      defaultValue: params.defaultValue,
      remembered: this.remembered,
      metrics: null,
    })
    this.keys = keys
    this.remembered = result.remembered
    const requested = (this.requested = { value: result.value, size: null })
    this.known = result.value
    if (!areSplitterValuesEqual(result.value, value)) {
      this.report(() => params.initialize(result.value))
    }
    // An adapter that syncs inside `initialize` (a watcher of the value) laid out from there.
    if (!metrics || this.requested !== requested) {
      return
    }
    let sizes = result.sizes
    if (this.pendingKeys.length > 0) {
      sizes = resolveSplitterPendingLayout({
        panels,
        constraints: this.getConstraints(),
        sizes,
        pendingKeys: this.pendingKeys,
        metrics,
      })
      this.pendingKeys = []
    }
    const rendered = validateSplitterLayout(sizes, this.getConstraints())
    const next = getSplitterValue(keys, rendered, result.value)
    this.requested = { value: next, size: metrics.size }
    if (!areSplitterValuesEqual(next, result.value)) {
      this.emit(next, REASONS.containerResize)
    }
  }

  /**
   * Reports a change that does not commit. `known` is set first, since an adapter may render
   * (and sync) inside `change`.
   */
  private emit(value: SplitterValue, reason: SplitterChangeReason) {
    const known = this.known
    this.known = value
    const details = this.details(value, reason)
    this.report(() => this.getParams().change(value, details), details, this.requested)
    if (details.isCanceled) {
      this.known = known
    }
  }

  /** The details of a change to `value`, which give its sizes in px at the space measured now. */
  private details(
    value: SplitterValue,
    reason: SplitterChangeReason,
    event?: Event,
    trigger?: Element,
  ): SplitterChangeEventDetails {
    const shared = this.metrics?.size
    const keys = this.getParams().panels.map((panel) => panel.key)
    return createSplitterChangeDetails(reason, event, trigger, (panel) =>
      shared == null || !keys.includes(panel) ? null : (value[panel] * shared) / 100,
    )
  }

  /** Runs a report to the adapter and marks its value stale until it renders the new one. */
  private report(
    run: () => void,
    details?: SplitterChangeEventDetails,
    requested: SplitterController['requested'] = null,
  ) {
    const params = this.getParams()
    const before = params.value
    const keys = params.panels.map((panel) => panel.key)
    run()
    if (!details?.isCanceled && this.getParams().value === before) {
      const { stale } = this
      const unanswered = stale?.value === before && sameKeys(keys, stale.keys)
      this.stale = {
        value: before,
        keys,
        size: this.metrics?.size ?? null,
        requested: (unanswered && stale.requested) || requested,
      }
    }
  }

  /**
   * Applies a layout the user or the app asked for: reports it, and unless canceled makes it the
   * requested layout, remembers the size of a panel it collapsed (from `from`) and commits.
   */
  private apply(
    sizes: readonly number[],
    reason: SplitterChangeReason,
    options: {
      event?: Event | undefined
      trigger?: Element | undefined
      commit: boolean
      from?: readonly number[] | undefined
    },
  ) {
    const params = this.getParams()
    const keys = params.panels.map((panel) => panel.key)
    const current = this.getSizes()
    const value = getSplitterValue(keys, sizes, params.value)
    if (areSplitterValuesEqual(value, params.value)) {
      return null
    }
    const { known, requested } = this
    this.known = value
    this.requested = { value, size: this.metrics?.size ?? null }
    const details = this.details(value, reason, options.event, options.trigger)
    this.report(() => params.change(value, details), details, requested)
    if (details.isCanceled) {
      this.known = known
      this.requested = requested
      return null
    }
    this.expandSizes = rememberSplitterExpandSizes({
      keys,
      constraints: this.getConstraints(),
      previous: options.from ?? current,
      next: sizes,
      memory: this.expandSizes,
    })
    if (options.commit) {
      params.commit(value, this.details(value, reason, options.event, options.trigger))
    }
    return value
  }

  private getExpandSize(panelIndex: number, constraints: readonly SplitterPanelConstraints[]) {
    const panel = this.getParams().panels[panelIndex]
    return getSplitterExpandSize({
      constraints: constraints[panelIndex],
      previousSize: this.expandSizes[panel.key],
      defaultSize: resolveSplitterSize(panel.defaultSize, this.metrics),
    })
  }

  // -------------------------------------------------------------------------------------------
  // Separators
  // -------------------------------------------------------------------------------------------

  /**
   * The index of the panel before a Separator: the Panels before it in the DOM, less one. `-1`
   * when it is not between two Panels.
   */
  getSeparatorIndex(element: HTMLElement) {
    const panels = this.panelElements
    let before = 0
    for (const panel of panels) {
      if (panel.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING) {
        before += 1
      }
    }
    const index = before - 1
    return index >= 0 && index < panels.length - 1 ? index : -1
  }

  /**
   * What a Separator reports, `null` while it is static: the Root or the Separator disabled, or
   * not between two known Panels (before hydration).
   */
  getSeparatorValues(element: HTMLElement): SplitterSeparatorValues | null {
    const params = this.getParams()
    const order = this.separatorElements.indexOf(element)
    const input = params.separators[order]
    if (order === -1 || !input || params.disabled || input.disabled) {
      return null
    }
    const index = this.getSeparatorIndex(element)
    if (index === -1 || index >= params.panels.length - 1) {
      return null
    }
    return getSplitterSeparatorValues({
      sizes: this.getSizes(),
      constraints: this.getConstraints(),
      index,
      primaryPanel: input.primaryPanel,
    })
  }

  private separatorOf(event: Event) {
    const element = event.currentTarget as HTMLElement
    const params = this.getParams()
    const input = params.separators[this.separatorElements.indexOf(element)]
    if (!input || !this.getSeparatorValues(element)) {
      return null
    }
    return { element, input, index: this.getSeparatorIndex(element) }
  }

  private axisPoint(event: PointerEvent) {
    return this.getParams().orientation === 'vertical' ? event.clientY : event.clientX
  }

  private handlePointerDown = (event: PointerEvent) => {
    if (event.button !== 0 || this.drag) {
      return
    }
    const separator = this.separatorOf(event)
    if (!separator) {
      return
    }
    const { element } = separator
    event.preventDefault()
    element.focus({ preventScroll: true, focusVisible: false } as FocusOptions)
    try {
      element.setPointerCapture(event.pointerId)
    } catch {
      // A pointer that is not active (a synthetic one) cannot be captured.
    }
    this.drag = {
      pointerId: event.pointerId,
      element,
      index: separator.index,
      start: this.axisPoint(event),
      sizes: this.getSizes(),
      value: null,
    }
    const win = ownerWindow(element)
    this.dragWindow = win
    win.addEventListener('blur', this.handleWindowBlur)
    this.getParams().setDragging(element)
  }

  private handlePointerMove = (event: PointerEvent) => {
    const drag = this.drag
    if (!drag || event.pointerId !== drag.pointerId) {
      return
    }
    const params = this.getParams()
    const sizes = getSplitterDragLayout({
      sizes: drag.sizes,
      constraints: this.getConstraints(),
      index: drag.index,
      offset: this.axisPoint(event) - drag.start,
      size: this.metrics?.size ?? 0,
      orientation: params.orientation,
      rtl: params.rtl,
    })
    const value = this.apply(sizes, REASONS.drag, {
      event,
      trigger: drag.element,
      commit: false,
      from: drag.sizes,
    })
    if (value) {
      drag.value = value
    }
  }

  private handlePointerEnd = (event: PointerEvent) => {
    if (this.drag && event.pointerId === this.drag.pointerId) {
      this.endDrag(event)
    }
  }

  private handleWindowBlur = (event: Event) => {
    if (this.drag) {
      this.endDrag(event)
    }
  }

  private endDrag(event?: Event) {
    const drag = this.drag!
    this.drag = null
    this.dragWindow?.removeEventListener('blur', this.handleWindowBlur)
    this.dragWindow = null
    try {
      if (drag.element.hasPointerCapture(drag.pointerId)) {
        drag.element.releasePointerCapture(drag.pointerId)
      }
    } catch {
      // Already released.
    }
    const params = this.getParams()
    params.setDragging(null)
    if (event && drag.value) {
      params.commit(drag.value, this.details(drag.value, REASONS.drag, event, drag.element))
    }
  }

  private handleKeyDown = (event: KeyboardEvent) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) {
      return
    }
    const separator = this.separatorOf(event)
    if (!separator) {
      return
    }
    const params = this.getParams()
    const constraints = this.getConstraints()
    const panel = separator.input.primaryPanel === 'after' ? separator.index + 1 : separator.index
    const sizes = getSplitterKeyDownLayout({
      key: event.key,
      shiftKey: event.shiftKey,
      orientation: params.orientation,
      rtl: params.rtl,
      step: resolveSplitterSize(params.step, this.metrics) ?? DEFAULT_STEP,
      largeStep: resolveSplitterSize(params.largeStep, this.metrics) ?? DEFAULT_LARGE_STEP,
      primaryPanel: separator.input.primaryPanel,
      sizes: this.getSizes(),
      constraints,
      index: separator.index,
      expandSize: this.getExpandSize(panel, constraints),
    })
    if (!sizes) {
      return
    }
    event.preventDefault()
    this.apply(sizes, REASONS.keyboard, { event, trigger: separator.element, commit: true })
  }

  private handleDoubleClick = (event: MouseEvent) => {
    const separator = this.separatorOf(event)
    if (!separator) {
      return
    }
    const constraints = this.getConstraints()
    const panel = separator.input.primaryPanel === 'after' ? separator.index + 1 : separator.index
    const sizes = toggleSplitterPanel({
      sizes: this.getSizes(),
      constraints,
      panelIndex: panel,
      expandSize: this.getExpandSize(panel, constraints),
      separatorIndex: separator.index,
    })
    if (sizes) {
      this.apply(sizes, REASONS.pointer, { event, trigger: separator.element, commit: true })
    }
  }

  // -------------------------------------------------------------------------------------------
  // actionsRef
  // -------------------------------------------------------------------------------------------

  private panelIndexOf(key: string) {
    return this.getParams().panels.findIndex((panel) => panel.key === key)
  }

  /** `actionsRef.resize`: a panel to a size in percent or with a unit. */
  resize(key: string, size: SplitterSize) {
    const index = this.panelIndexOf(key)
    const target = resolveSplitterSize(size, this.metrics)
    if (index === -1 || target == null) {
      return
    }
    const sizes = resizeSplitterPanel(this.getSizes(), this.getConstraints(), index, target)
    this.apply(sizes, REASONS.imperativeAction, { commit: true })
  }

  /** `actionsRef.collapse`: a collapsible, expanded panel to its `collapsedSize`. */
  collapse(key: string) {
    const index = this.panelIndexOf(key)
    const constraints = this.getConstraints()
    const sizes = this.getSizes()
    const panel = constraints[index]
    if (!panel?.collapsible || isSplitterPanelCollapsed(sizes[index], panel)) {
      return
    }
    const next = resizeSplitterPanel(sizes, constraints, index, panel.collapsedSize)
    this.apply(next, REASONS.imperativeAction, { commit: true })
  }

  /** `actionsRef.expand`: a collapsed panel to its size before collapsing. */
  expand(key: string) {
    const index = this.panelIndexOf(key)
    const constraints = this.getConstraints()
    const sizes = this.getSizes()
    const panel = constraints[index]
    if (!panel || !isSplitterPanelCollapsed(sizes[index], panel)) {
      return
    }
    const next = resizeSplitterPanel(
      sizes,
      constraints,
      index,
      this.getExpandSize(index, constraints),
    )
    this.apply(next, REASONS.imperativeAction, { commit: true })
  }

  /** `actionsRef.reset`: back to `defaultValue` and the Panels' `defaultSize`. */
  reset() {
    const params = this.getParams()
    const sizes = getSplitterInitialLayout({
      panels: params.panels,
      constraints: this.getConstraints(),
      defaultValue: params.defaultValue,
      metrics: this.metrics,
    })
    this.apply(sizes, REASONS.imperativeAction, { commit: true })
  }

  // -------------------------------------------------------------------------------------------
  // Development warnings
  // -------------------------------------------------------------------------------------------

  /**
   * Warns once (development only), after a tick, when a widget Separator has no name: neither its
   * own nor its primary panel's.
   */
  checkSeparatorNames() {
    if (process.env.NODE_ENV === 'production') {
      return
    }
    this.nameTimeout.start(0, () => {
      const unnamed = this.separatorElements.some(
        (element) =>
          element.isConnected &&
          element.hasAttribute('tabindex') &&
          !element.hasAttribute('aria-label') &&
          !element.hasAttribute('aria-labelledby'),
      )
      if (unnamed) {
        warn(NAME_WARNING)
      }
    })
  }

  /**
   * Warns once (development only), after a tick, when the Root's Panels and Separators do not
   * alternate, a Panel at each end.
   */
  checkOrder() {
    if (process.env.NODE_ENV === 'production') {
      return
    }
    this.orderTimeout.start(0, () => {
      const { root } = this
      if (!root) {
        return
      }
      const parts = [...this.panelElements, ...this.separatorElements].filter(
        (element) => element.isConnected && contains(root, element),
      )
      parts.sort((a, b) =>
        a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
      )
      const valid = parts.every(
        (element, index) => this.panelElements.includes(element) === (index % 2 === 0),
      )
      if (!valid || (parts.length > 0 && parts.length % 2 === 0)) {
        warn(ORDER_WARNING)
      }
    })
  }

  /** Warns once (development only) when the rendered panels' sizes do not sum to 100. */
  checkValue(value: SplitterValue) {
    if (process.env.NODE_ENV === 'production') {
      return
    }
    const sizes = getSplitterSizes(
      this.getParams().panels.map((panel) => panel.key),
      value,
    )
    if (sizes.some((size) => size == null)) {
      return
    }
    const total = sizes.reduce<number>((sum, size) => sum + size!, 0)
    if (sizes.length > 0 && Math.abs(total - 100) > 0.01) {
      warn(VALUE_WARNING)
    }
  }

  dispose() {
    this.connected = false
    this.separatorElements.forEach((element) => this.listenToSeparator(element, false))
    this.resizeObserver?.disconnect()
    this.resizeObserver = null
    this.dragWindow?.removeEventListener('blur', this.handleWindowBlur)
    this.dragWindow = null
    this.drag = null
    this.nameTimeout.clear()
    this.orderTimeout.clear()
  }
}

const NAME_WARNING =
  'Splitter: a Separator has no accessible name, so screen readers announce a separator without ' +
  'saying which pane it resizes. Pass `aria-label` or `aria-labelledby` to Splitter.Separator, ' +
  'or name its primary Splitter.Panel.'

const ORDER_WARNING =
  'Splitter: the Panels and Separators of a Root are not in order, so a Separator does not sit ' +
  'between the two panels it resizes. Render one Splitter.Separator between each pair of ' +
  'Splitter.Panel elements, with a Panel at each end.'

const VALUE_WARNING =
  'Splitter: the sizes in `value` of the rendered panels do not sum to 100, so they are scaled ' +
  'and the layout differs from the value. Pass sizes in percent that sum to 100.'

// ---------------------------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------------------------

/** The Root: a flex container on the axis; no role and no ARIA. */
export function getSplitterRootProps(options: {
  orientation: SplitterOrientation
  dragging: boolean
}): Props {
  return { style: getSplitterRootStyle(options) }
}

/** A Panel: its id, the inline flex sizing, and `inert` while its size is 0. */
export function getSplitterPanelProps(options: {
  id: string | undefined
  size: number
  orientation: SplitterOrientation
  panel: SplitterPanelInput
  collapsed: boolean
  pending: boolean
}): Props {
  return {
    id: options.id,
    inert: options.size <= 1e-6 ? true : undefined,
    style: getSplitterPanelStyle(options),
  }
}

/**
 * A Separator: static (`role` and `aria-orientation` only) without values, a focusable widget
 * with them: the primary panel's values, the value text, `aria-controls`, and the primary
 * panel's name unless the Separator has its own.
 */
export function getSplitterSeparatorProps(options: {
  orientation: SplitterOrientation
  values: SplitterSeparatorValues | null
  step: SplitterSize
  locale?: Intl.LocalesArgument | undefined
  getAriaValueText?: ((formattedValue: string, value: number) => string) | undefined
  /** The primary panel's id. */
  panelId: string | undefined
  /** Whether the Separator has its own `aria-label` or `aria-labelledby`. */
  named: boolean
  /** The primary panel's `aria-label` and `aria-labelledby`. */
  panelLabel?: { label?: string | undefined; labelledBy?: string | undefined } | undefined
}): Props {
  const { values, step } = options
  const props: Props = {
    role: 'separator',
    'aria-orientation': getSplitterSeparatorOrientation(options.orientation),
    style: { touchAction: 'none' },
  }
  if (!values) {
    return props
  }
  const formatted = formatSplitterValueText(values.size, options.locale)
  props.tabIndex = 0
  props['aria-valuenow'] = roundSplitterSize(values.size, step)
  props['aria-valuemin'] = roundSplitterSize(values.min, step)
  props['aria-valuemax'] = roundSplitterSize(values.max, step)
  props['aria-valuetext'] = options.getAriaValueText
    ? options.getAriaValueText(formatted, values.size)
    : formatted
  props['aria-controls'] = options.panelId
  if (!options.named) {
    if (options.panelLabel?.labelledBy) {
      props['aria-labelledby'] = options.panelLabel.labelledBy
    } else if (options.panelLabel?.label) {
      props['aria-label'] = options.panelLabel.label
    }
  }
  return props
}

// ---------------------------------------------------------------------------------------------
// Primitive
// ---------------------------------------------------------------------------------------------
const EMPTY_VALUE: SplitterValue = {}

const parseSize = (text: string | null): SplitterSize =>
  /^-?\d+(?:\.\d+)?$/.test(text!) ? Number(text) : text!

const stepOption = (percent: number) => ({
  ...opt.value<SplitterSize>({ default: percent }),
  parse: parseSize,
})

/** A Panel's sizing props, as `SplitterPanel` takes them. */
export interface SplitterFallbackPanel {
  value?: string | undefined
  defaultSize?: SplitterSize | undefined
}

/**
 * The share of what is left that a Panel without a size renders before the first layout, from
 * the Panels the renderer is about to render: what the server renders without measuring.
 */
export function getSplitterFallbackShare(
  panels: readonly SplitterFallbackPanel[],
  value: SplitterValue | undefined,
  defaultValue: SplitterValue | undefined,
) {
  let known = 0
  let unknown = 0
  for (const panel of panels) {
    const key = panel.value
    const size =
      (key != null ? (value?.[key] ?? defaultValue?.[key]) : undefined) ??
      resolveSplitterSize(panel.defaultSize, null)
    if (size == null) {
      unknown += 1
    } else {
      known += size
    }
  }
  return unknown > 0 ? Math.max(100 - known, 0) / unknown : 0
}

const splitterOptions = /* @__PURE__ */ defineOptions({
  value: /* @__PURE__ */ opt.value<SplitterValue, string, SplitterChangeSizes>({
    controlled: true,
    default: EMPTY_VALUE,
    reasons: [
      REASONS.keyboard,
      REASONS.drag,
      REASONS.pointer,
      REASONS.imperativeAction,
      REASONS.missing,
      REASONS.initial,
      REASONS.containerResize,
    ],
  }),
  onValueCommitted:
    /* @__PURE__ */ opt.callback<
      (value: SplitterValue, eventDetails: SplitterChangeEventDetails) => void
    >(),
  orientation: /* @__PURE__ */ opt.enum(['horizontal', 'vertical'], {
    default: 'horizontal' as SplitterOrientation,
  }),
  disabled: /* @__PURE__ */ opt.boolean({ default: false }),
  step: /* @__PURE__ */ stepOption(DEFAULT_STEP),
  largeStep: /* @__PURE__ */ stepOption(DEFAULT_LARGE_STEP),
  locale: /* @__PURE__ */ opt.value<Intl.LocalesArgument | undefined>(),
  actionsRef: /* @__PURE__ */ opt.value<
    { current: SplitterActions | null } | ((actions: SplitterActions | null) => void) | undefined
  >(),
  /** `getSplitterFallbackShare` of the Panels the renderer renders. */
  fallbackShare: /* @__PURE__ */ opt.number({ default: 0, internal: true }),
  /** Renders a drag's change before returning (React's `flushSync`); runs it as is by default. */
  flush: /* @__PURE__ */ opt.callback<(fn: () => void) => void>({ internal: true }),
})

type SplitterOptions = ResolvedOptions<typeof splitterOptions>

export interface SplitterActions {
  /** Resizes a panel, by its `value`, to a size in percent or with a unit. */
  resize(panel: string, size: SplitterSize): void
  /** Collapses a collapsible panel to its `collapsedSize`. */
  collapse(panel: string): void
  /** Expands a collapsed panel to its size before collapsing. */
  expand(panel: string): void
  /** Returns to `defaultValue` and the panels' `defaultSize`. */
  reset(): void
}

interface SplitterEntry {
  readonly element: HTMLElement
  readonly part: PartContext
}

/** The instance's controller and its registered parts; made by the api, so absent on a server. */
export interface SplitterRuntime {
  readonly controller: SplitterController
  readonly panels: Set<SplitterEntry>
  readonly separators: Map<unknown, SplitterEntry>
  orderedPanels: SplitterEntry[]
  orderedSeparators: SplitterEntry[]
}

const splitterState = () => ({
  /** Whether the text direction is right to left; the renderer's. */
  rtl: false,
  /** Whether the shared space has been measured. */
  measured: false,
  /** The key of the Separator a drag runs on. */
  dragging: undefined as unknown,
  /** Raised each time the registered parts or their props change. */
  order: 0,
  /** The runtime, once the api made it, and the parts as the renderer renders them before it. */
  box: {
    runtime: undefined,
    rendered: { panels: new Map(), separators: new Map() },
  } as SplitterBox,
})

export interface RenderedPanel {
  size: number
  input: SplitterPanelInput
  label: { label?: string | undefined; labelledBy?: string | undefined }
}

export interface SplitterBox {
  runtime: SplitterRuntime | undefined
  /**
   * Until the parts are registered (the server, the render that hydrates): each Panel's size,
   * limits and name, and each Separator's position, in the order the renderer first renders them.
   */
  rendered: { panels: Map<string, RenderedPanel>; separators: Map<unknown, number> }
}

interface SplitterView {
  readonly value: SplitterValue
  readonly rtl: boolean
  readonly measured: boolean
  readonly dragging: unknown
  readonly order: number
  readonly box: SplitterBox
}

export interface SplitterPanelPartProps {
  key: string | undefined
  value: string | undefined
  defaultSize: SplitterSize | undefined
  minSize: SplitterSize
  maxSize: SplitterSize
  collapsible: boolean
  collapsedSize: SplitterSize
  collapseThreshold: SplitterSize | undefined
  resizeBehavior: SplitterResizeBehavior
  disabled: boolean
  'aria-label': string | undefined
  'aria-labelledby': string | undefined
}

export interface SplitterSeparatorPartProps {
  key: unknown
  primaryPanel: SplitterPrimaryPanel
  disabled: boolean
  getAriaValueText: ((formattedValue: string, value: number) => string) | undefined
  'aria-label': string | undefined
  'aria-labelledby': string | undefined
}

/** A Panel's input from its props; `part.props` in `bind` are as rendered, without defaults. */
const panelInput = (props: Partial<SplitterPanelPartProps>): SplitterPanelInput => ({
  key: props.key ?? '',
  defaultSize: props.defaultSize,
  minSize: props.minSize ?? 0,
  maxSize: props.maxSize ?? 100,
  collapsible: props.collapsible ?? false,
  collapsedSize: props.collapsedSize ?? 0,
  collapseThreshold: props.collapseThreshold,
  resizeBehavior: props.resizeBehavior ?? 'preserve-relative-size',
  disabled: props.disabled ?? false,
})

const separatorInput = (props: Partial<SplitterSeparatorPartProps>): SplitterSeparatorInput => ({
  primaryPanel: props.primaryPanel ?? 'before',
  disabled: props.disabled ?? false,
})

const panelLabel = (entry: SplitterEntry) => ({
  label: entry.part.props['aria-label'] as string | undefined,
  labelledBy: entry.part.props['aria-labelledby'] as string | undefined,
})

function byDocumentOrder(a: SplitterEntry, b: SplitterEntry) {
  return a.element.compareDocumentPosition(b.element) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1
}

/** What the registered parts give the controller; a change of it raises `order`. */
const signatureOf = (panels: SplitterEntry[], separators: SplitterEntry[]) => [
  ...panels.flatMap((entry) => [
    entry.element,
    entry.element.id,
    ...Object.values(panelInput(entry.part.props as Partial<SplitterPanelPartProps>)).map(String),
    ...Object.values(panelLabel(entry)),
  ]),
  ...separators.flatMap((entry) => [
    entry.element,
    ...Object.values(separatorInput(entry.part.props as Partial<SplitterSeparatorPartProps>)),
  ]),
]

const setRef = (ref: SplitterOptions['actionsRef'], value: SplitterActions | null) => {
  if (typeof ref === 'function') ref(value)
  else if (ref) ref.current = value
}

export interface SplitterApi {
  readonly runtime: SplitterRuntime
  /** The renderer's direction. */
  setRtl(rtl: boolean): void
  attachRoot(element: HTMLElement, part: PartContext): () => void
  attachPanel(element: HTMLElement, part: PartContext): () => void
  attachSeparator(element: HTMLElement, part: PartContext): () => void
}

type SplitterContext = Context<typeof splitterOptions, ReturnType<typeof splitterState>>

const apis = new WeakMap<object, SplitterApi>()

/** One api per instance: the kernel asks for one per change source. */
function apiOf(context: SplitterContext) {
  let api = apis.get(context.instance)
  if (!api) {
    api = createApi(context)
    apis.set(context.instance, api)
  }
  return api
}

const defaultValueOf = (options: SplitterOptions) =>
  (options as { defaultValue?: SplitterValue }).defaultValue

function createApi(context: SplitterContext): SplitterApi {
  const state = () => context.state as unknown as SplitterView
  const options = () => context.options as SplitterOptions
  let root: HTMLElement | null = null
  let signature: unknown[] = []
  let queued = false
  let released = false
  const separatorKeys = new Map<HTMLElement, unknown>()
  const runtime: SplitterRuntime = {
    panels: new Set(),
    separators: new Map(),
    orderedPanels: [],
    orderedSeparators: [],
    controller: new SplitterController(() => {
      const current = options()
      return {
        value: state().value,
        defaultValue: defaultValueOf(current),
        panels: runtime.orderedPanels.map((entry) =>
          panelInput(entry.part.props as Partial<SplitterPanelPartProps>),
        ),
        separators: runtime.orderedSeparators.map((entry) =>
          separatorInput(entry.part.props as Partial<SplitterSeparatorPartProps>),
        ),
        orientation: current.orientation,
        rtl: state().rtl,
        disabled: current.disabled,
        step: current.step,
        largeStep: current.largeStep,
        change(value, details) {
          const run = () => {
            context.change('value', value, { reason: details.reason, shared: details as never })
            context.instance.settle()
          }
          if (details.reason === REASONS.drag) (options().flush ?? ((fn) => fn()))(run)
          else run()
        },
        commit(value, details) {
          options().onValueCommitted?.(value, details)
        },
        initialize(value) {
          if (options().value === undefined) context.set('value' as never, value as never)
        },
        setDragging(separator) {
          context.set('dragging', separator ? separatorKeys.get(separator) : undefined)
        },
        setMeasured(measured) {
          context.set('measured', measured)
        },
      }
    }),
  }
  const { controller } = runtime
  ;(context.state as unknown as SplitterView).box.runtime = runtime

  /** Sorts the parts into document order, gives them to the controller, and lays them out. */
  const update = () => {
    queued = released = false
    if (!root) return
    const panels = [...runtime.panels]
    panels.sort(byDocumentOrder)
    const separators = [...runtime.separators.values()]
    separators.sort(byDocumentOrder)
    const next = signatureOf(panels, separators)
    const changed =
      next.length !== signature.length || next.some((value, at) => value !== signature[at])
    runtime.orderedPanels = panels
    runtime.orderedSeparators = separators
    controller.setPanelElements(panels.map((entry) => entry.element))
    controller.setSeparatorElements(separators.map((entry) => entry.element))
    if (changed) {
      signature = next
      context.set('order', state().order + 1)
      controller.checkOrder()
      controller.checkSeparatorNames()
    }
    controller.sync()
    const value = options().value
    if (changed && value) controller.checkValue(value)
  }
  // A release waits a microtask more: a renderer may bind the part that takes its place (a Panel
  // given another key) a microtask after it releases one, and the layout takes both as one change.
  const run = () => {
    if (!queued) return
    if (released) {
      released = false
      queueMicrotask(run)
    } else update()
  }
  const schedule = () => {
    if (queued || !root) return
    queued = true
    queueMicrotask(run)
  }
  const attach = (register: () => () => void, part: PartContext) => {
    const release = register()
    const stop = part.watchProps?.(schedule)
    schedule()
    return () => {
      stop?.()
      release()
      released = true
      schedule()
    }
  }

  const stopWatch = context.instance.watch((tracker) => {
    const view = context.instance.view(tracker)
    const { value } = view.state as unknown as SplitterView
    const { disabled, orientation, step, largeStep } = view.options as SplitterOptions
    void [disabled, orientation, step, largeStep]
    if (!root) return
    controller.sync()
    if ((view.options as SplitterOptions).value) controller.checkValue(value)
  })
  context.own(() => {
    stopWatch()
    controller.dispose()
  })

  const actions: SplitterActions = {
    resize: (panel, size) => controller.resize(panel, size),
    collapse: (panel) => controller.collapse(panel),
    expand: (panel) => controller.expand(panel),
    reset: () => controller.reset(),
  }

  return {
    runtime,
    setRtl(rtl) {
      if (state().rtl !== rtl) context.set('rtl', rtl)
    },
    attachRoot(element, part) {
      root = element
      controller.setRootElement(element)
      controller.connect()
      update()
      const ref = options().actionsRef
      setRef(ref, actions)
      const stop = part.watchProps?.(schedule)
      return () => {
        stop?.()
        setRef(ref, null)
        controller.dispose()
        if (root === element) {
          root = null
          controller.setRootElement(null)
        }
      }
    },
    attachPanel(element, part) {
      const entry = { element, part }
      return attach(() => {
        runtime.panels.add(entry)
        return () => runtime.panels.delete(entry)
      }, part)
    },
    attachSeparator(element, part) {
      const entry = { element, part }
      const key = part.props.key
      return attach(() => {
        runtime.separators.set(key, entry)
        separatorKeys.set(element, key)
        const stop = part.watchProps?.(() => controller.checkSeparatorNames())
        return () => {
          stop?.()
          if (runtime.separators.get(key) === entry) runtime.separators.delete(key)
          if (separatorKeys.get(element) === key) separatorKeys.delete(element)
        }
      }, part)
    },
  }
}

const on = (value: boolean) => (value ? '' : undefined)

const SEPARATOR_ARIA = [
  'role',
  'aria-orientation',
  'tabindex',
  'aria-valuenow',
  'aria-valuemin',
  'aria-valuemax',
  'aria-valuetext',
  'aria-controls',
  'aria-label',
  'aria-labelledby',
]

const separatorDragging = (state: SplitterView, props: SplitterSeparatorPartProps) =>
  state.dragging !== undefined && state.dragging === props.key

function panelModel(state: SplitterView, options: SplitterOptions, props: SplitterPanelPartProps) {
  const input = panelInput(props)
  const { key } = input
  const pending =
    !state.measured &&
    getSplitterPendingKeys({
      panels: [input],
      value: options.value,
      defaultValue: defaultValueOf(options),
    }).length > 0
  const size =
    state.value[key] ??
    options.value?.[key] ??
    defaultValueOf(options)?.[key] ??
    resolveSplitterSize(props.defaultSize, null) ??
    options.fallbackShare
  const metrics = state.measured ? (state.box.runtime?.controller.getMetrics() ?? null) : null
  const collapsed = isSplitterPanelCollapsed(size, resolveSplitterPanelConstraints(input, metrics))
  if (state.order === 0) {
    state.box.rendered.panels.set(key, {
      size,
      input,
      label: { label: props['aria-label'], labelledBy: props['aria-labelledby'] },
    })
  }
  return { input, size, collapsed, pending }
}

interface SeparatorModel {
  values: SplitterSeparatorValues
  panelId: string | undefined
  panelLabel: { label?: string | undefined; labelledBy?: string | undefined } | undefined
}

/** A Separator's values and its primary Panel's id and name, `null` while it is static. */
function separatorModel(
  state: SplitterView,
  options: SplitterOptions,
  props: SplitterSeparatorPartProps,
): SeparatorModel | null {
  const { order, value, measured } = state
  void [value, measured, options.disabled, options.orientation, props.disabled, props.primaryPanel]
  if (order === 0) return renderedSeparatorModel(state, options, props)
  const runtime = state.box.runtime
  const entry = runtime?.separators.get(props.key)
  const values = entry ? runtime!.controller.getSeparatorValues(entry.element) : null
  if (!values) return null
  const primary = runtime!.orderedPanels[values.panel]
  return {
    values,
    panelId: primary?.element.id || undefined,
    panelLabel: primary ? panelLabel(primary) : undefined,
  }
}

const OPEN_PANEL = /* @__PURE__ */ resolveSplitterPanelConstraints(panelInput({}), null)

/**
 * A Separator's values before the parts are registered (the server and the render that hydrates
 * it), from what the renderer rendered before it, which every renderer has rendered by then: the
 * `n`th Separator sits after Panel `n`, its primary Panel, at the size that Panel renders, and
 * the Panels after it are taken as one without limits until the controller knows them. One whose
 * primary Panel comes after it stays static until then.
 */
function renderedSeparatorModel(
  state: SplitterView,
  options: SplitterOptions,
  props: SplitterSeparatorPartProps,
): SeparatorModel | null {
  const { panels, separators } = state.box.rendered
  if (!separators.has(props.key)) separators.set(props.key, separators.size)
  const index = separators.get(props.key)!
  const before = [...panels.values()].slice(0, index + 1)
  if (options.disabled || props.disabled || props.primaryPanel === 'after') return null
  if (before.length <= index) return null
  const rest = Math.max(100 - before.reduce((total, panel) => total + panel.size, 0), 0)
  const values = getSplitterSeparatorValues({
    sizes: [...before.map((panel) => panel.size), rest],
    constraints: [
      ...before.map((panel) => resolveSplitterPanelConstraints(panel.input, null)),
      OPEN_PANEL,
    ],
    index,
    primaryPanel: 'before',
  })
  return { values, panelId: undefined, panelLabel: before[index]!.label }
}

/**
 * Splitter as a primitive (01 · The primitive): the Root lays out the keyed `panel` and
 * `separator` slots with `SplitterController`, which the api makes and the Root's `bind`
 * connects. The parts register through their `bind`; after each change of them the api sorts them
 * into document order, raises `order` and syncs the layout. A Panel's size is the value, its
 * props or the renderer's `fallbackShare`, as the server renders; a Separator is a widget from the
 * server on, with the values of the Panel rendered before it until the parts are registered, and
 * static once registered where it does not sit between two Panels.
 */
export const splitterPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'splitter',
  options: splitterOptions,
  state: splitterState,
  api: (context) => apiOf(context as never),
  slots: (slot) => ({
    root: slot({
      attrs: {
        style: (state, options) =>
          styleToString(
            getSplitterRootStyle({
              orientation: options.orientation,
              dragging: (state as unknown as SplitterView).dragging !== undefined,
            }),
          ),
        'data-orientation': (_, options) => options.orientation,
        'data-dragging': (state) => on((state as unknown as SplitterView).dragging !== undefined),
        'data-disabled': (_, options) => on(options.disabled),
      },
      bind: (element, part) =>
        (part.api as SplitterApi).attachRoot(element as HTMLElement, part as PartContext),
      state: (state, options) => ({
        orientation: options.orientation,
        dragging: (state as unknown as SplitterView).dragging !== undefined,
        disabled: options.disabled,
      }),
    }),
    panel: slot({
      props: {
        key: /* @__PURE__ */ opt.value<string>({ internal: true }),
        value: /* @__PURE__ */ opt.string(),
        defaultSize: /* @__PURE__ */ opt.value<SplitterSize | undefined>(),
        minSize: /* @__PURE__ */ opt.value<SplitterSize>({ default: 0 }),
        maxSize: /* @__PURE__ */ opt.value<SplitterSize>({ default: 100 }),
        collapsible: /* @__PURE__ */ opt.boolean({ default: false }),
        collapsedSize: /* @__PURE__ */ opt.value<SplitterSize>({ default: 0 }),
        collapseThreshold: /* @__PURE__ */ opt.value<SplitterSize | undefined>(),
        resizeBehavior: /* @__PURE__ */ opt.enum(
          ['preserve-relative-size', 'preserve-pixel-size'],
          {
            default: 'preserve-relative-size' as SplitterResizeBehavior,
          },
        ),
        disabled: /* @__PURE__ */ opt.boolean({ default: false }),
        /** The Panel's name, which its Separators take when they have none. */
        'aria-label': /* @__PURE__ */ opt.string({ internal: true }),
        'aria-labelledby': /* @__PURE__ */ opt.string({ internal: true }),
      },
      attrs: {
        'aria-label': (_, __, props: SplitterPanelPartProps) => props['aria-label'],
        'aria-labelledby': (_, __, props: SplitterPanelPartProps) => props['aria-labelledby'],
        inert: (state, options, props: SplitterPanelPartProps) =>
          panelModel(state as never, options as SplitterOptions, props).size <= 1e-6
            ? ''
            : undefined,
        style: (state, options, props: SplitterPanelPartProps) => {
          const model = panelModel(state as never, options as SplitterOptions, props)
          return styleToString(
            getSplitterPanelStyle({
              size: model.size,
              orientation: (options as SplitterOptions).orientation,
              panel: model.input,
              collapsed: model.collapsed,
              pending: model.pending,
            }),
          )
        },
        'data-orientation': (_, options) => options.orientation,
        'data-collapsed': (state, options, props: SplitterPanelPartProps) =>
          on(panelModel(state as never, options as SplitterOptions, props).collapsed),
        'data-disabled': (_, __, props: SplitterPanelPartProps) => on(props.disabled),
      },
      bind: (element, part) =>
        (part.api as SplitterApi).attachPanel(element as HTMLElement, part as PartContext),
      state: (state, options, props: SplitterPanelPartProps) => {
        const model = panelModel(state as never, options as SplitterOptions, props)
        return {
          size: model.size,
          collapsed: model.collapsed,
          disabled: props.disabled,
          orientation: options.orientation,
        }
      },
    }),
    separator: slot({
      props: {
        key: /* @__PURE__ */ opt.value<unknown>({ internal: true }),
        primaryPanel: /* @__PURE__ */ opt.enum(['before', 'after'], {
          default: 'before' as SplitterPrimaryPanel,
        }),
        disabled: /* @__PURE__ */ opt.boolean({ default: false }),
        getAriaValueText:
          /* @__PURE__ */ opt.callback<(formattedValue: string, value: number) => string>(),
        /** The Separator's own name, which replaces its primary Panel's. */
        'aria-label': /* @__PURE__ */ opt.string({ internal: true }),
        'aria-labelledby': /* @__PURE__ */ opt.string({ internal: true }),
      },
      attrs: {
        aria: /* @__PURE__ */ names(
          SEPARATOR_ARIA,
          (state, options, props: SplitterSeparatorPartProps) => {
            const model = separatorModel(state as never, options as SplitterOptions, props)
            const own = {
              'aria-label': props['aria-label'],
              'aria-labelledby': props['aria-labelledby'],
            }
            const {
              style: _style,
              tabIndex,
              ...aria
            } = getSplitterSeparatorProps({
              orientation: (options as SplitterOptions).orientation,
              values: model?.values ?? null,
              step: (options as SplitterOptions).step,
              locale: getRangeLocale(
                (options as SplitterOptions).locale,
                (state as unknown as SplitterView).order !== 0,
              ),
              getAriaValueText: props.getAriaValueText,
              panelId: model?.panelId,
              named: Boolean(own['aria-label'] || own['aria-labelledby']),
              panelLabel: model?.panelLabel,
            })
            const out: Record<string, string | undefined> = { tabindex: undefined, ...own }
            for (const [name, value] of Object.entries({ tabindex: tabIndex, ...aria })) {
              if (value != null) out[name] = String(value)
            }
            return out
          },
        ),
        style: 'touch-action: none;',
        'data-orientation': (_, options) =>
          getSplitterSeparatorOrientation((options as SplitterOptions).orientation),
        'data-dragging': (state, _, props: SplitterSeparatorPartProps) =>
          on(separatorDragging(state as never, props)),
        'data-disabled': (_, options, props: SplitterSeparatorPartProps) =>
          on((options as SplitterOptions).disabled || props.disabled),
        'data-at-min': (state, options, props: SplitterSeparatorPartProps) =>
          on(
            Boolean(
              separatorModel(state as never, options as SplitterOptions, props)?.values.atMin,
            ),
          ),
        'data-at-max': (state, options, props: SplitterSeparatorPartProps) =>
          on(
            Boolean(
              separatorModel(state as never, options as SplitterOptions, props)?.values.atMax,
            ),
          ),
      },
      bind: (element, part) =>
        (part.api as SplitterApi).attachSeparator(element as HTMLElement, part as PartContext),
      state: (state, options, props: SplitterSeparatorPartProps) => {
        const model = separatorModel(state as never, options as SplitterOptions, props)
        return {
          orientation: getSplitterSeparatorOrientation((options as SplitterOptions).orientation),
          dragging: separatorDragging(state as never, props),
          disabled: (options as SplitterOptions).disabled || props.disabled,
          atMin: model?.values.atMin ?? false,
          atMax: model?.values.atMax ?? false,
        }
      },
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const splitterTags = { root: 'div', panel: 'div', separator: 'div' } as const

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const splitterSamples = {
  value: [{ a: 0, b: 100 }],
  defaultValue: [undefined, { a: 40, b: 60 }],
}

export const splitterTree: PartTree = {
  component: 'Splitter',
  root: {
    part: 'Root',
    options: true,
    bind: { value: 'value' },
    handlers: { onValueChange: 'value?' },
    children: [
      {
        part: 'Panel',
        props: {
          value: 'a',
          'aria-label': 'Files',
          defaultSize: 30,
          collapsible: true,
          minSize: 10,
        },
      },
      { part: 'Separator' },
      { part: 'Panel', props: { value: 'b', 'aria-label': 'Editor', maxSize: 90 } },
      { part: 'Separator', when: 'pending', props: { 'aria-label': 'Resize the outline' } },
      { part: 'Panel', when: 'pending', props: { value: 'c', defaultSize: '120px' } },
    ],
  },
}
