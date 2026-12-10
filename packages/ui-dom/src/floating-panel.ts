import {
  FLOATING_PANEL_BOUNDARY_ERROR,
  REASONS,
  clampFloatingPanelPosition,
  clampFloatingPanelSize,
  createChangeEventDetails,
  getFloatingPanelAbilities,
  getFloatingPanelCentredPosition,
  getFloatingPanelKeyAction,
  getFloatingPanelLayout,
  getFloatingPanelLimits,
  getFloatingPanelPopupStyle,
  getFloatingPanelPopupTabIndex,
  getNextFloatingPanelStage,
  isSameFloatingPanelPosition,
  isSameFloatingPanelSize,
  resizeFloatingPanel,
  resizeFloatingPanelByKey,
  sanitizeFloatingPanelPosition,
  sanitizeFloatingPanelSize,
} from '@hamur/ui-core'
import type {
  ChangeEventDetails,
  FloatingPanelBoundaryKind,
  FloatingPanelGeometryChangeReason,
  FloatingPanelLayout,
  FloatingPanelLimits,
  FloatingPanelPosition,
  FloatingPanelResizeHandlePosition,
  FloatingPanelSize,
  FloatingPanelStage,
  FloatingPanelStageAction,
  FloatingPanelStageChangeReason,
} from '@hamur/ui-core'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { activeElement, closest, contains, getTarget } from '@hamur/ui-utils/shadowDom'
import {
  DEFAULT_FLOATING_PANEL_LABELS,
  getFloatingPanelLabels,
  getFloatingPanelToggleProps,
} from '@hamur/ui-core'
import type { FloatingPanelLabels } from '@hamur/ui-core'
import { definePrimitive, defineOptions, opt } from '@hamur/ui-core/primitive/index'
import type { ResolvedOptions, StateView, PartTree } from '@hamur/ui-core/primitive/index'
import { styleToString } from '@hamur/ui-core/props'
import { getClipboardTriggerText } from './clipboard'
import { dialogSlots, dialogState, DialogHandle } from './dialog'
import { INTERACTIVE_SELECTOR } from './interactive'
import { createDialogRuntime } from './popups/dialogRuntime'
import type { DialogRenderer } from './popups/dialogRuntime'
import { retainedRuntime } from './popups/popupRuntime'
import type { PopupKernel, PopupPart } from './popups/popupRuntime'
import { on, popupPrimitiveAsleep } from './popups/popupSlots'

/**
 * The DOM glue of Floating Panel, on core's `floating-panel` decisions: the boundary and Popup
 * measuring and their observers, the pointer gestures with capture, scale, Escape and cancel, the
 * move and resize keys, the Escape scope of Dialog's open change, the focus moves, and the
 * per-Document stack. The adapters render the parts from `getModel()` and hand the parts' events
 * to the `handle*` methods.
 */

export type FloatingPanelChangeEventDetails<Reason extends string> = ChangeEventDetails<Reason>

export type FloatingPanelBoundary = 'viewport' | Element | null

export interface FloatingPanelControllerParams {
  /** `undefined` when uncontrolled. */
  position: FloatingPanelPosition | undefined
  defaultPosition: FloatingPanelPosition | undefined
  size: FloatingPanelSize | undefined
  defaultSize: FloatingPanelSize | undefined
  stage: FloatingPanelStage | undefined
  defaultStage: FloatingPanelStage
  minSize: FloatingPanelSize | undefined
  maxSize: FloatingPanelSize | undefined
  /** `null` while an element boundary is not available yet: measured as the viewport. */
  boundary: FloatingPanelBoundary
  draggable: boolean
  resizable: boolean
  step: number
  largeStep: number
  onPositionChange?:
    | ((
        position: FloatingPanelPosition,
        details: FloatingPanelChangeEventDetails<FloatingPanelGeometryChangeReason>,
      ) => void)
    | undefined
  onPositionCommitted?:
    | ((
        position: FloatingPanelPosition,
        details: FloatingPanelChangeEventDetails<FloatingPanelGeometryChangeReason>,
      ) => void)
    | undefined
  onSizeChange?:
    | ((
        size: FloatingPanelSize,
        details: FloatingPanelChangeEventDetails<FloatingPanelGeometryChangeReason>,
      ) => void)
    | undefined
  onSizeCommitted?:
    | ((
        size: FloatingPanelSize,
        details: FloatingPanelChangeEventDetails<FloatingPanelGeometryChangeReason>,
      ) => void)
    | undefined
  onStageChange?:
    | ((
        stage: FloatingPanelStage,
        details: FloatingPanelChangeEventDetails<FloatingPanelStageChangeReason>,
      ) => void)
    | undefined
}

export interface FloatingPanelSnapshot {
  /** The uncontrolled position, size and stage. */
  position: FloatingPanelPosition | undefined
  size: FloatingPanelSize | undefined
  stage: FloatingPanelStage
  /** The Popup's border box, measured. */
  measured: FloatingPanelSize | null
  /** The boundary's box, measured. */
  boundary: FloatingPanelSize | null
  dragging: boolean
  resizing: FloatingPanelResizeHandlePosition | null
  /** The place in the Document's stack, 0 at the back; -1 when not stacked. */
  index: number
  topmost: boolean
}

export interface FloatingPanelModel {
  stage: FloatingPanelStage
  layout: FloatingPanelLayout
  limits: FloatingPanelLimits
  boundaryKind: FloatingPanelBoundaryKind
  canMove: boolean
  canResize: boolean
  dragging: boolean
  resizing: FloatingPanelResizeHandlePosition | null
  index: number
  topmost: boolean
  /** The DragHandle's `data-disabled`. */
  dragDisabled: boolean
  /** The ResizeHandles' `data-disabled`. */
  resizeDisabled: boolean
  tabIndex: number
  style: Record<string, string>
}

/** The open change details Dialog hands its `onOpenChange`. */
export interface FloatingPanelOpenChangeDetails {
  reason: string
  event: Event | undefined
  cancel(): void
  readonly isCanceled: boolean
}

interface Gesture {
  kind: 'move' | 'resize'
  handle: FloatingPanelResizeHandlePosition | undefined
  element: Element
  pointerId: number
  startX: number
  startY: number
  start: FloatingPanelPosition & FloatingPanelSize
  scale: number
  moved: boolean
  changedPosition: boolean
  changedSize: boolean
  listeners: AbortController
}

// ---------------------------------------------------------------------------------------------
// The per-Document stack

interface Stack {
  order: FloatingPanelController[]
}

const stacks = new WeakMap<Document, Stack>()

function getStack(doc: Document) {
  let stack = stacks.get(doc)
  if (!stack) {
    stack = { order: [] }
    stacks.set(doc, stack)
  }
  return stack
}

function renumber(stack: Stack) {
  stack.order.forEach((controller, index) => {
    controller.setStackIndex(index, index === stack.order.length - 1)
  })
}

/**
 * Logs once per Root when an element boundary is not the Popup's containing block, since
 * positions are measured from the boundary and applied from the containing block.
 */
export function warnFloatingPanelBoundary(popup: HTMLElement, boundary: Element) {
  if (popup.offsetParent !== null && popup.offsetParent !== boundary) {
    console.error(FLOATING_PANEL_BOUNDARY_ERROR)
    return true
  }
  return false
}

export class FloatingPanelController {
  private snapshot: FloatingPanelSnapshot
  private subscribers = new Set<() => void>()

  private popup: HTMLElement | null = null
  private open = false
  private stackDoc: Document | null = null
  private popupListeners: AbortController | null = null
  private popupObserver: ResizeObserver | null = null

  private boundaryTarget: FloatingPanelBoundary | undefined = undefined
  private boundaryListeners: AbortController | null = null
  private boundaryObserver: ResizeObserver | null = null
  private boundaryDoc: Document | null = null
  private connected = false

  private gesture: Gesture | null = null
  private keyPending = { position: false, size: false }
  private autoCentred = false
  private warned = false
  private lastStage: FloatingPanelStage
  private stageBeforeMinimize: FloatingPanelStage = 'normal'
  private lastPosition: FloatingPanelPosition | undefined
  private lastSize: FloatingPanelSize | undefined
  private bodyHidden = false

  constructor(private getParams: () => FloatingPanelControllerParams) {
    const params = getParams()
    this.snapshot = {
      position: params.defaultPosition,
      size: params.defaultSize,
      stage: params.defaultStage,
      measured: null,
      boundary: null,
      dragging: false,
      resizing: null,
      index: -1,
      topmost: false,
    }
    this.lastStage = params.stage ?? params.defaultStage
  }

  // -------------------------------------------------------------------------------------------
  // Snapshot and model

  subscribe = (listener: () => void) => {
    this.subscribers.add(listener)
    return () => {
      this.subscribers.delete(listener)
    }
  }

  getSnapshot = (): FloatingPanelSnapshot => this.snapshot

  private setState(partial: Partial<FloatingPanelSnapshot>) {
    this.snapshot = { ...this.snapshot, ...partial }
    this.subscribers.forEach((listener) => listener())
  }

  /** The rendered model from the current params and state. */
  getModel(): FloatingPanelModel {
    const params = this.getParams()
    const state = this.snapshot
    const stage = params.stage ?? state.stage
    if (stage !== this.lastStage) {
      if (stage === 'minimized') {
        this.stageBeforeMinimize = this.lastStage
      }
      this.lastStage = stage
    }
    const limits = getFloatingPanelLimits(params.minSize, params.maxSize)
    const layout = this.getLayout(state.boundary, state.measured, stage, limits)
    const { canMove, canResize } = getFloatingPanelAbilities(
      stage,
      params.draggable,
      params.resizable,
    )
    const boundaryKind: FloatingPanelBoundaryKind =
      params.boundary && params.boundary !== 'viewport' ? 'element' : 'viewport'
    return {
      stage,
      layout,
      limits,
      boundaryKind,
      canMove,
      canResize,
      dragging: state.dragging,
      resizing: state.resizing,
      index: state.index,
      topmost: state.topmost,
      dragDisabled: !canMove,
      resizeDisabled: !canResize,
      tabIndex: getFloatingPanelPopupTabIndex(params.draggable, params.resizable),
      style: getFloatingPanelPopupStyle({ layout, stage, boundaryKind, index: state.index }),
    }
  }

  private getRequestedPosition() {
    const params = this.getParams()
    const value = params.position !== undefined ? params.position : this.snapshot.position
    this.lastPosition =
      value === undefined ? undefined : sanitizeFloatingPanelPosition(value, this.lastPosition)
    return this.lastPosition
  }

  private getRequestedSize() {
    const params = this.getParams()
    const value = params.size !== undefined ? params.size : this.snapshot.size
    this.lastSize =
      value === undefined ? undefined : sanitizeFloatingPanelSize(value, this.lastSize)
    return this.lastSize
  }

  private getLayout(
    boundary: FloatingPanelSize | null,
    measured: FloatingPanelSize | null,
    stage: FloatingPanelStage,
    limits: FloatingPanelLimits,
  ) {
    return getFloatingPanelLayout({
      position: this.getRequestedPosition(),
      size: this.getRequestedSize(),
      measured,
      boundary,
      stage,
      limits,
    })
  }

  // -------------------------------------------------------------------------------------------
  // Reports

  private reportPosition(
    next: FloatingPanelPosition,
    reason: FloatingPanelGeometryChangeReason,
    event: Event | undefined,
    write = true,
  ) {
    const params = this.getParams()
    const details = createChangeEventDetails(reason, event)
    params.onPositionChange?.(next, details)
    if (details.isCanceled) {
      return false
    }
    if (write && params.position === undefined) {
      this.setState({ position: next })
    }
    return true
  }

  private reportSize(
    next: FloatingPanelSize,
    reason: FloatingPanelGeometryChangeReason,
    event: Event | undefined,
    write = true,
  ) {
    const params = this.getParams()
    const details = createChangeEventDetails(reason, event)
    params.onSizeChange?.(next, details)
    if (details.isCanceled) {
      return false
    }
    if (write && params.size === undefined) {
      this.setState({ size: next })
    }
    return true
  }

  private setStage(
    next: FloatingPanelStage,
    reason: FloatingPanelStageChangeReason,
    event: Event | undefined,
  ) {
    const params = this.getParams()
    const details = createChangeEventDetails(reason, event)
    params.onStageChange?.(next, details)
    if (details.isCanceled) {
      return
    }
    if (params.stage === undefined) {
      this.setState({ stage: next })
    }
  }

  private changeStage(
    action: FloatingPanelStageAction,
    reason: FloatingPanelStageChangeReason,
    event: Event | undefined,
  ) {
    const { stage } = this.getModel()
    this.setStage(getNextFloatingPanelStage(stage, action, this.stageBeforeMinimize), reason, event)
  }

  // -------------------------------------------------------------------------------------------
  // Lifecycle

  /** Measures and observes the boundary. Call on mount; `dispose()` undoes it. */
  connect() {
    this.connected = true
    this.bindBoundary()
  }

  /**
   * Call after every render with the snapshot it rendered: follows a changed boundary, and while
   * the Popup is centred re-measures the placed box until it is stable.
   */
  sync(rendered: FloatingPanelSnapshot) {
    if (!this.connected) {
      return
    }
    if (this.getParams().boundary !== this.boundaryTarget) {
      this.bindBoundary()
    }
    const popup = this.popup
    if (!popup || rendered !== this.snapshot) {
      return
    }
    const boundary = this.getParams().boundary
    if (!this.warned && boundary && boundary !== 'viewport') {
      this.warned = warnFloatingPanelBoundary(popup, boundary)
    }
    if (this.autoCentred) {
      this.applyMeasured(measure(popup), true)
    }
  }

  dispose() {
    this.connected = false
    this.endGesture()
    this.boundaryListeners?.abort()
    this.boundaryListeners = null
    this.boundaryObserver?.disconnect()
    this.boundaryObserver = null
    this.boundaryTarget = undefined
    this.detachPopup()
  }

  /**
   * The Popup element and the open state, after every render of the Popup: a mounted Popup is
   * measured and observed, an open one is stacked in front; `focus` focuses it when it opens.
   */
  syncPopup(element: HTMLElement | null, open: boolean, focus = false) {
    if (element !== this.popup) {
      this.detachPopup()
      if (element) {
        this.attachPopup(element)
      }
    }
    const nextOpen = open && element !== null
    if (nextOpen === this.open) {
      return
    }
    this.open = nextOpen
    if (nextOpen && element) {
      if (focus) {
        element.focus({ preventScroll: true })
      }
      const stack = getStack(ownerDocument(element))
      this.stackDoc = ownerDocument(element)
      stack.order.push(this)
      renumber(stack)
    } else {
      this.unstack()
    }
  }

  private attachPopup(element: HTMLElement) {
    this.popup = element
    const listeners = new AbortController()
    this.popupListeners = listeners
    const { signal } = listeners
    element.addEventListener('pointerdown', this.bringToFront, { signal, capture: true })
    element.addEventListener('focusin', this.bringToFront, { signal })
    const Observer = ownerWindow(element).ResizeObserver
    if (typeof Observer === 'function') {
      this.popupObserver = new Observer(() => {
        if (this.popup) {
          this.applyMeasured(measure(this.popup), false)
        }
      })
      this.popupObserver.observe(element)
    }
    if (this.boundaryDoc && ownerDocument(element) !== this.boundaryDoc) {
      this.bindBoundary()
    }
    this.applyMeasured(measure(element), false)
  }

  private detachPopup() {
    this.endGesture()
    this.popupListeners?.abort()
    this.popupListeners = null
    this.popupObserver?.disconnect()
    this.popupObserver = null
    this.popup = null
    this.open = false
    this.unstack()
  }

  // -------------------------------------------------------------------------------------------
  // Stack

  private unstack() {
    const doc = this.stackDoc
    if (!doc) {
      return
    }
    this.stackDoc = null
    const stack = getStack(doc)
    const index = stack.order.indexOf(this)
    if (index !== -1) {
      stack.order.splice(index, 1)
      renumber(stack)
    }
    this.setStackIndex(-1, false)
  }

  /** Called by the stack. */
  setStackIndex(index: number, topmost: boolean) {
    if (this.snapshot.index !== index || this.snapshot.topmost !== topmost) {
      this.setState({ index, topmost })
    }
  }

  private bringToFront = () => {
    const doc = this.stackDoc
    if (!doc) {
      return
    }
    const stack = getStack(doc)
    const index = stack.order.indexOf(this)
    if (index === -1 || index === stack.order.length - 1) {
      return
    }
    stack.order.splice(index, 1)
    stack.order.push(this)
    renumber(stack)
  }

  // -------------------------------------------------------------------------------------------
  // Measuring

  private getDocument(boundary: FloatingPanelBoundary | undefined) {
    if (this.popup) {
      return ownerDocument(this.popup)
    }
    if (boundary && boundary !== 'viewport') {
      return ownerDocument(boundary)
    }
    return typeof document === 'undefined' ? null : document
  }

  private getBoundaryElement() {
    const boundary = this.getParams().boundary
    return boundary && boundary !== 'viewport' ? boundary : null
  }

  private measureBoundary(): FloatingPanelSize | null {
    const element = this.getBoundaryElement()
    if (element) {
      return { width: element.clientWidth, height: element.clientHeight }
    }
    const doc = this.getDocument(null)
    if (!doc) {
      return null
    }
    const root = doc.documentElement
    return { width: root.clientWidth, height: root.clientHeight }
  }

  private bindBoundary() {
    this.boundaryListeners?.abort()
    this.boundaryListeners = null
    this.boundaryObserver?.disconnect()
    this.boundaryObserver = null
    const boundary = this.getParams().boundary
    this.boundaryTarget = boundary
    this.applyBoundary(this.measureBoundary(), REASONS.none, undefined)
    const element = this.getBoundaryElement()
    this.boundaryDoc = null
    if (element) {
      const Observer = ownerWindow(element).ResizeObserver
      if (typeof Observer === 'function') {
        this.boundaryObserver = new Observer(() => {
          this.applyBoundary(this.measureBoundary(), REASONS.containerResize, undefined)
        })
        this.boundaryObserver.observe(element)
      }
      return
    }
    const doc = this.getDocument(boundary)
    this.boundaryDoc = doc
    if (!doc) {
      return
    }
    const listeners = new AbortController()
    this.boundaryListeners = listeners
    ownerWindow(doc.documentElement).addEventListener(
      'resize',
      (event) => {
        this.applyBoundary(this.measureBoundary(), REASONS.windowResize, event)
      },
      { signal: listeners.signal },
    )
  }

  /**
   * A changed boundary box re-clamps the rendered rect, reported without a state write or a
   * commit, so the requested rect returns when the boundary grows back.
   */
  private applyBoundary(
    next: FloatingPanelSize | null,
    reason: FloatingPanelGeometryChangeReason,
    event: Event | undefined,
  ) {
    const previous = this.snapshot.boundary
    if (isSameFloatingPanelSize(previous, next)) {
      return
    }
    if (previous && next) {
      const { stage, limits, layout: before } = this.getModel()
      const after = this.getLayout(next, this.snapshot.measured, stage, limits)
      if (after.size && !isSameFloatingPanelSize(before.size, after.size)) {
        this.reportSize(after.size, reason, event, false)
      }
      if (after.position && !isSameFloatingPanelPosition(before.position, after.position)) {
        this.reportPosition(after.position, reason, event, false)
      }
    }
    this.setState({ boundary: next })
  }

  /**
   * A new Popup box: without a position the panel is centred at it, unreported; otherwise a
   * content-sized box that grew past the boundary moves back inside, reported with `none`.
   */
  private applyMeasured(next: FloatingPanelSize, fromSync: boolean) {
    const state = this.snapshot
    if (isSameFloatingPanelSize(state.measured, next)) {
      if (fromSync) {
        this.autoCentred = false
      }
      return
    }
    const params = this.getParams()
    const model = this.getModel()
    const requested = this.getRequestedPosition()
    const boundary = state.boundary
    if ((requested === undefined || (this.autoCentred && fromSync)) && boundary) {
      this.autoCentred = true
      const requestedSize = this.getRequestedSize()
      const box = requestedSize
        ? clampFloatingPanelSize(requestedSize, model.limits, boundary)
        : next
      const centred = getFloatingPanelCentredPosition(box, boundary)
      this.setState(
        params.position === undefined ? { measured: next, position: centred } : { measured: next },
      )
      return
    }
    if (state.measured && requested) {
      const after = this.getLayout(boundary, next, model.stage, model.limits)
      if (after.position && !isSameFloatingPanelPosition(after.position, model.layout.position)) {
        this.reportPosition(after.position, REASONS.none, undefined)
      }
    }
    this.setState({ measured: next })
  }

  // -------------------------------------------------------------------------------------------
  // Gestures

  /** A primary press on the DragHandle outside its controls: focus, then a move. */
  handleDragHandlePointerDown(event: PointerEvent, handle: HTMLElement) {
    if (event.button !== 0 || this.isOnControl(event, handle)) {
      return
    }
    const popup = this.popup
    if (popup) {
      if (!contains(popup, activeElement(ownerDocument(popup)))) {
        popup.focus({ preventScroll: true })
      }
      event.preventDefault()
    }
    if (!this.getModel().canMove) {
      return
    }
    this.startGesture('move', undefined, event, handle)
  }

  /** A double-click on the DragHandle outside its controls toggles `maximized`. */
  handleDragHandleDoubleClick(event: MouseEvent, handle: HTMLElement) {
    if (this.isOnControl(event, handle)) {
      return
    }
    this.changeStage('double-click', REASONS.pointer, event)
  }

  handleResizeHandlePointerDown(
    event: PointerEvent,
    handle: HTMLElement,
    position: FloatingPanelResizeHandlePosition,
  ) {
    if (event.button !== 0 || !this.getModel().canResize) {
      return
    }
    event.preventDefault()
    this.startGesture('resize', position, event, handle)
  }

  private isOnControl(event: Event, handle: HTMLElement) {
    const target = getTarget(event) as Element | null
    const control = target ? closest(target, INTERACTIVE_SELECTOR) : null
    return control !== null && contains(handle, control)
  }

  private startGesture(
    kind: Gesture['kind'],
    handle: FloatingPanelResizeHandlePosition | undefined,
    event: PointerEvent,
    element: HTMLElement,
  ) {
    if (this.gesture) {
      return
    }
    const { layout } = this.getModel()
    const popup = this.popup
    const size =
      layout.size || !popup ? layout.box : { width: popup.offsetWidth, height: popup.offsetHeight }
    const position = layout.position ?? { x: 0, y: 0 }
    const boundaryElement = this.getBoundaryElement() as HTMLElement | null
    let scale = 1
    if (boundaryElement && boundaryElement.offsetWidth) {
      scale = boundaryElement.getBoundingClientRect().width / boundaryElement.offsetWidth || 1
    }
    const listeners = new AbortController()
    const { signal } = listeners
    this.gesture = {
      kind,
      handle,
      element,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      start: { ...position, ...size },
      scale,
      moved: false,
      changedPosition: false,
      changedSize: false,
      listeners,
    }
    const doc = ownerDocument(element)
    element.addEventListener('pointermove', this.handlePointerMove, { signal })
    element.addEventListener('pointerup', this.handlePointerUp, { signal })
    element.addEventListener('pointercancel', this.handlePointerCancel, { signal })
    element.addEventListener('lostpointercapture', this.handlePointerUp, { signal })
    ownerWindow(element).addEventListener('keydown', this.handleGestureKeyDown, {
      signal,
      capture: true,
    })
    doc.addEventListener('selectstart', preventDefault, { signal })
    try {
      element.setPointerCapture(event.pointerId)
    } catch {
      // The pointer is no longer active.
    }
  }

  private handlePointerMove = (event: PointerEvent) => {
    const gesture = this.gesture
    if (!gesture || gesture.pointerId !== event.pointerId) {
      return
    }
    const model = this.getModel()
    const boundary = this.snapshot.boundary
    const dx = (event.clientX - gesture.startX) / gesture.scale
    const dy = (event.clientY - gesture.startY) / gesture.scale
    const { start } = gesture
    if (gesture.kind === 'move') {
      if (!gesture.moved) {
        gesture.moved = true
        this.setState({ dragging: true })
      }
      const next = clampFloatingPanelPosition(
        { x: start.x + dx, y: start.y + dy },
        model.layout.box,
        boundary,
      )
      if (
        !isSameFloatingPanelPosition(next, model.layout.position) &&
        this.reportPosition(next, REASONS.drag, event)
      ) {
        gesture.changedPosition = true
      }
      return
    }
    if (!gesture.moved && gesture.handle) {
      gesture.moved = true
      this.setState({ resizing: gesture.handle })
    }
    const rect = resizeFloatingPanel(start, gesture.handle!, dx, dy, model.limits, boundary)
    const size = { width: rect.width, height: rect.height }
    const position = { x: rect.x, y: rect.y }
    if (
      !isSameFloatingPanelSize(size, model.layout.size) &&
      this.reportSize(size, REASONS.drag, event)
    ) {
      gesture.changedSize = true
    }
    if (
      !isSameFloatingPanelPosition(position, model.layout.position) &&
      this.reportPosition(position, REASONS.drag, event)
    ) {
      gesture.changedPosition = true
    }
  }

  private handlePointerUp = (event: PointerEvent) => {
    const gesture = this.gesture
    if (!gesture || gesture.pointerId !== event.pointerId) {
      return
    }
    this.endGesture()
    const params = this.getParams()
    const { layout } = this.getModel()
    if (gesture.changedPosition && layout.position) {
      params.onPositionCommitted?.(layout.position, createChangeEventDetails(REASONS.drag, event))
    }
    if (gesture.changedSize && layout.size) {
      params.onSizeCommitted?.(layout.size, createChangeEventDetails(REASONS.drag, event))
    }
  }

  private handlePointerCancel = (event: PointerEvent) => {
    const gesture = this.gesture
    if (!gesture || gesture.pointerId !== event.pointerId) {
      return
    }
    this.restoreGesture(gesture, REASONS.none, event)
  }

  private handleGestureKeyDown = (event: KeyboardEvent) => {
    const gesture = this.gesture
    if (!gesture || event.key !== 'Escape') {
      return
    }
    event.preventDefault()
    event.stopPropagation()
    this.restoreGesture(gesture, REASONS.escapeKey, event)
  }

  private restoreGesture(
    gesture: Gesture,
    reason: FloatingPanelGeometryChangeReason,
    event: Event,
  ) {
    this.endGesture()
    const { layout } = this.getModel()
    const { x, y, width, height } = gesture.start
    if (gesture.kind === 'resize' && !isSameFloatingPanelSize(layout.size, { width, height })) {
      this.reportSize({ width, height }, reason, event)
    }
    if (!isSameFloatingPanelPosition(layout.position, { x, y })) {
      this.reportPosition({ x, y }, reason, event)
    }
  }

  /** Ends a running gesture and removes its window and document listeners. */
  private endGesture() {
    const gesture = this.gesture
    if (!gesture) {
      return
    }
    this.gesture = null
    gesture.listeners.abort()
    try {
      if (gesture.element.hasPointerCapture?.(gesture.pointerId)) {
        gesture.element.releasePointerCapture(gesture.pointerId)
      }
    } catch {
      // The pointer is already released.
    }
    if (this.snapshot.dragging || this.snapshot.resizing !== null) {
      this.setState({ dragging: false, resizing: null })
    }
  }

  // -------------------------------------------------------------------------------------------
  // Keys

  /** The Popup's `keydown`: the move and resize keys when the Popup itself is the target. */
  handleKeyDown(event: KeyboardEvent) {
    const model = this.getModel()
    const params = this.getParams()
    const action = getFloatingPanelKeyAction(event, {
      targetIsPopup: this.popup !== null && getTarget(event) === this.popup,
      step: params.step,
      largeStep: params.largeStep,
      canMove: model.canMove,
      canResize: model.canResize,
    })
    if (!action) {
      return
    }
    event.preventDefault()
    const { layout, limits } = model
    const boundary = this.snapshot.boundary
    const position = layout.position ?? { x: 0, y: 0 }
    if (action.type === 'resize') {
      const next = resizeFloatingPanelByKey(
        { ...position, ...layout.box },
        action.dx,
        action.dy,
        limits,
        boundary,
      )
      if (
        !isSameFloatingPanelSize(next, layout.size) &&
        this.reportSize(next, REASONS.keyboard, event)
      ) {
        this.keyPending.size = true
      }
      return
    }
    const next = clampFloatingPanelPosition(
      { x: position.x + action.dx, y: position.y + action.dy },
      layout.box,
      boundary,
    )
    if (
      !isSameFloatingPanelPosition(next, layout.position) &&
      this.reportPosition(next, REASONS.keyboard, event)
    ) {
      this.keyPending.position = true
    }
  }

  /** The Popup's `keyup`: commits what the keys changed. */
  handleKeyUp(event: KeyboardEvent) {
    const pending = this.keyPending
    this.keyPending = { position: false, size: false }
    const params = this.getParams()
    const { layout } = this.getModel()
    if (pending.position && layout.position) {
      params.onPositionCommitted?.(
        layout.position,
        createChangeEventDetails(REASONS.keyboard, event),
      )
    }
    if (pending.size && layout.size) {
      params.onSizeCommitted?.(layout.size, createChangeEventDetails(REASONS.keyboard, event))
    }
  }

  // -------------------------------------------------------------------------------------------
  // Stages, open changes and focus

  pressMaximize(event: Event) {
    this.changeStage('maximize', REASONS.maximizePress, event)
  }

  pressMinimize(event: Event) {
    this.changeStage('minimize', REASONS.minimizePress, event)
  }

  /**
   * Dialog's open change, scoped: an Escape outside the Popup or during a gesture is canceled
   * before `onOpenChange`; a close then returns the stage to `normal` with the close's reason.
   */
  handleOpenChange(
    open: boolean,
    details: FloatingPanelOpenChangeDetails,
    onOpenChange: ((open: boolean, details: any) => void) | undefined,
  ) {
    if (!open && details.reason === REASONS.escapeKey) {
      const target = details.event ? (getTarget(details.event) as Element | null) : null
      const popup = this.popup
      if (this.gesture || (popup && target && !contains(popup, target))) {
        details.cancel()
        return
      }
    }
    onOpenChange?.(open, details)
    if (details.isCanceled || open) {
      return
    }
    if (this.getModel().stage !== 'normal') {
      this.changeStage('close', details.reason as FloatingPanelStageChangeReason, details.event)
    }
  }

  /** After every render of the Body: hiding it with focus inside moves focus to the Popup. */
  syncBody(element: HTMLElement | null, hidden: boolean) {
    const wasHidden = this.bodyHidden
    this.bodyHidden = hidden
    if (!hidden || wasHidden || !element || !this.popup) {
      return
    }
    if (contains(element, activeElement(ownerDocument(element)))) {
      this.popup.focus({ preventScroll: true })
    }
  }
}

function measure(element: HTMLElement): FloatingPanelSize {
  return { width: element.offsetWidth, height: element.offsetHeight }
}

function preventDefault(event: Event) {
  event.preventDefault()
}

// ---------------------------------------------------------------------------------------------
// Primitive
const value = <T>() => /* @__PURE__ */ opt.value<T>()

type BoundaryOption = 'viewport' | Element | { readonly current: Element | null } | undefined

const floatingPanelOptions = /* @__PURE__ */ defineOptions({
  open: value<boolean | undefined>(),
  defaultOpen: /* @__PURE__ */ opt.boolean({ default: false }),
  onOpenChange: /* @__PURE__ */ opt.callback<(open: boolean, details: any) => void>(),
  onOpenChangeComplete: /* @__PURE__ */ opt.callback<(open: boolean) => void>(),
  actionsRef: value<{ current: unknown } | undefined>(),
  triggerId: /* @__PURE__ */ opt.id({ nullable: true }),
  defaultTriggerId: /* @__PURE__ */ opt.id({ nullable: true }),
  handle: value<FloatingPanelHandle<any> | undefined>(),
  position: value<FloatingPanelPosition | undefined>(),
  defaultPosition: value<FloatingPanelPosition | undefined>(),
  onPositionChange: value<FloatingPanelControllerParams['onPositionChange']>(),
  onPositionCommitted: value<FloatingPanelControllerParams['onPositionCommitted']>(),
  size: value<FloatingPanelSize | undefined>(),
  defaultSize: value<FloatingPanelSize | undefined>(),
  onSizeChange: value<FloatingPanelControllerParams['onSizeChange']>(),
  onSizeCommitted: value<FloatingPanelControllerParams['onSizeCommitted']>(),
  stage: value<FloatingPanelStage | undefined>(),
  defaultStage: /* @__PURE__ */ opt.value<FloatingPanelStage>({
    default: 'normal' as FloatingPanelStage,
  }),
  onStageChange: value<FloatingPanelControllerParams['onStageChange']>(),
  minSize: value<FloatingPanelSize | undefined>(),
  maxSize: value<FloatingPanelSize | undefined>(),
  boundary: /* @__PURE__ */ opt.value<BoundaryOption>({ default: 'viewport' }),
  draggable: /* @__PURE__ */ opt.boolean({ default: true }),
  resizable: /* @__PURE__ */ opt.boolean({ default: true }),
  step: /* @__PURE__ */ opt.number({ default: 1 }),
  largeStep: /* @__PURE__ */ opt.number({ default: 10 }),
  labels: value<Partial<FloatingPanelLabels> | undefined>(),
  /** Dialog's, fixed: a floating panel is never modal and a press outside never closes it. */
  modal: /* @__PURE__ */ opt.value<false>({ default: false, internal: true }),
  disablePointerDismissal: /* @__PURE__ */ opt.boolean({ default: true, internal: true }),
  /** What the renderer gives the popup layer (`flushSync`, the enclosing dialog). */
  renderer: /* @__PURE__ */ opt.value<DialogRenderer | undefined>({ internal: true }),
})

type Options = ResolvedOptions<typeof floatingPanelOptions>

const boundaryOf = (boundary: BoundaryOption): FloatingPanelBoundary => {
  if (boundary === 'viewport' || boundary == null) return 'viewport'
  return 'current' in boundary ? boundary.current : boundary
}

const paramsOf = (options: Options): FloatingPanelControllerParams => ({
  position: options.position,
  defaultPosition: options.defaultPosition,
  size: options.size,
  defaultSize: options.defaultSize,
  stage: options.stage,
  defaultStage: options.defaultStage,
  minSize: options.minSize,
  maxSize: options.maxSize,
  get boundary() {
    return boundaryOf(options.boundary)
  },
  draggable: options.draggable,
  resizable: options.resizable,
  step: options.step,
  largeStep: options.largeStep,
  onPositionChange: options.onPositionChange,
  onPositionCommitted: options.onPositionCommitted,
  onSizeChange: options.onSizeChange,
  onSizeCommitted: options.onSizeCommitted,
  onStageChange: options.onStageChange,
})

/**
 * The instance's controller, kept in its state: a server renders the model from it too. The
 * runtime makes it read the live options; until then it reads the options of the last evaluation.
 */
interface FloatingPanelBox {
  controller: FloatingPanelController | undefined
  options: () => Options
  live: boolean
  /** The snapshot the Popup last rendered, which `controller.sync` checks against. */
  rendered: FloatingPanelSnapshot | null
}

/** The kernel state of a floating panel: the dialog's, the controller's snapshot and the toggles' text. */
export const floatingPanelState = (options: Options) => ({
  ...dialogState(options as never),
  panel: null as FloatingPanelSnapshot | null,
  box: {
    controller: undefined,
    options: () => options,
    live: false,
    rendered: null,
  } as FloatingPanelBox,
  /** The rendered text of each toggle, by key, once bound. */
  toggleText: {} as Readonly<Record<string, string>>,
})

type View = StateView<ReturnType<typeof floatingPanelState>>

function controllerOf(state: View, options: Options) {
  const { box } = state
  if (!box.live) box.options = () => options
  box.controller ??= new FloatingPanelController(() => paramsOf(box.options()))
  return box.controller
}

/** The model the parts render, read with what it depends on so a change renders them again. */
function modelOf(state: View, options: Options) {
  void state.panel
  void [options.position, options.size, options.stage, options.minSize, options.maxSize]
  void [options.boundary, options.draggable, options.resizable]
  return controllerOf(state, options).getModel()
}

/**
 * The runtime: Dialog's in its `dialog` mode, never modal and never dismissed by a press outside,
 * whose open change goes through the controller's Escape scope first; and the controller,
 * connected while the root lives, mirrored into the kernel's `panel`.
 */
export function createFloatingPanelRuntime(kernel: PopupKernel) {
  const view = () => kernel.instance.state as unknown as View
  const options = () => kernel.options as Options
  const box = view().box
  box.options = options
  box.live = true
  const controller = controllerOf(view(), options())
  const forced: Record<PropertyKey, unknown> = {
    onOpenChange: (open: boolean, details: FloatingPanelOpenChangeDetails) =>
      controller.handleOpenChange(open, details, kernel.options.onOpenChange),
  }
  // The options view is read key by key; a spread of it would read none.
  const dialogOptions = new Proxy(forced, {
    get: (target, key) => (key in target ? target[key] : kernel.options[key as string]),
  })
  const dialogKernel: PopupKernel = {
    instance: kernel.instance,
    options: dialogOptions,
    set: kernel.set,
    change: kernel.change,
  }
  let popup: HTMLElement | null = null
  const dialog = createDialogRuntime(dialogKernel, 'dialog', {
    initialFocus: () => ({ current: popup }),
  })
  const stopSnapshot = controller.subscribe(() => kernel.set('panel', controller.getSnapshot()))
  kernel.set('panel', controller.getSnapshot())
  controller.connect()

  function bindPopup(element: HTMLElement, part: PopupPart) {
    popup = element
    const release = dialog.bindings.bindPopup(element, part)
    const sync = () => {
      controller.syncPopup(element, Boolean(view().open), part.props.initialFocus === undefined)
      controller.sync(box.rendered ?? controller.getSnapshot())
    }
    sync()
    const stop = part.watchProps?.(sync)
    return () => {
      stop?.()
      controller.syncPopup(null, false)
      if (popup === element) popup = null
      release()
    }
  }

  function bindBody(element: HTMLElement, part: PopupPart) {
    const sync = () => controller.syncBody(element, controller.getModel().stage === 'minimized')
    sync()
    const stop = part.watchProps?.(sync)
    return () => {
      stop?.()
      controller.syncBody(null, false)
    }
  }

  /** A toggle's rendered text, outside `aria-hidden` descendants, after each commit. */
  function bindToggle(element: HTMLElement, part: PopupPart) {
    const key = part.props.key
    const sync = () => {
      const text = getClipboardTriggerText(element)
      const texts = view().toggleText
      if (texts[key] !== text) kernel.set('toggleText', { ...texts, [key]: text })
    }
    sync()
    const stop = part.watchProps?.(sync)
    return () => {
      stop?.()
      const { [key]: _, ...rest } = view().toggleText
      kernel.set('toggleText', rest)
    }
  }

  return {
    ...dialog,
    controller,
    bindPopup: dialog.base.keep(bindPopup),
    bindBody,
    bindToggle,
    destroy() {
      stopSnapshot()
      controller.dispose()
      dialog.destroy()
    },
  }
}

export type FloatingPanelRuntime = ReturnType<typeof createFloatingPanelRuntime>

const runtimeOf = (api: unknown) => api as FloatingPanelRuntime

interface ToggleProps {
  key: string
  nativeButton: boolean
  text: string | undefined
  'aria-label': string | undefined
  'aria-labelledby': string | undefined
}

const toggleSlot = (slot: any, kind: 'maximize' | 'minimize') => {
  const pressed = (state: View, options: Options) =>
    modelOf(state, options).stage === (kind === 'maximize' ? 'maximized' : 'minimized')
  const name = (state: View, options: Options, props: ToggleProps) => {
    const rendered = state.toggleText[props.key] ?? null
    return getFloatingPanelToggleProps({
      pressed: pressed(state, options),
      text: rendered ?? props.text ?? '',
      ariaLabel: props['aria-label'],
      ariaLabelledBy: props['aria-labelledby'],
      label: getFloatingPanelLabels(options.labels)[kind] ?? DEFAULT_FLOATING_PANEL_LABELS[kind],
    })
  }
  return slot({
    props: {
      key: /* @__PURE__ */ opt.id(),
      nativeButton: /* @__PURE__ */ opt.boolean({ default: true }),
      /** The text of the children, as the renderer sees them before the first commit. */
      text: /* @__PURE__ */ opt.string({ internal: true }),
      'aria-label': /* @__PURE__ */ opt.string({ internal: true }),
      'aria-labelledby': /* @__PURE__ */ opt.string({ internal: true }),
    },
    attrs: {
      type: (_: View, __: Options, props: ToggleProps) =>
        props.nativeButton ? 'button' : undefined,
      role: (_: View, __: Options, props: ToggleProps) =>
        props.nativeButton ? undefined : 'button',
      tabindex: (_: View, __: Options, props: ToggleProps) =>
        props.nativeButton ? undefined : '0',
      'aria-pressed': (state: View, options: Options) => String(pressed(state, options)),
      'aria-label': (state: View, options: Options, props: ToggleProps) =>
        name(state, options, props)['aria-label'] as string | undefined,
      'aria-labelledby': (_: View, __: Options, props: ToggleProps) => props['aria-labelledby'],
      'data-pressed': (state: View, options: Options) => on(pressed(state, options)),
    },
    press: (part: any, event: Event) => {
      const { controller } = runtimeOf(part.api)
      if (kind === 'maximize') controller.pressMaximize(event)
      else controller.pressMinimize(event)
    },
    bind: (el: Element, part: any) => runtimeOf(part.api).bindToggle(el as HTMLElement, part),
    state: (state: View, options: Options) => ({
      pressed: pressed(state, options),
      disabled: false,
    }),
  })
}

const floatingPanelSlots = (slot: any) => {
  const dialog = dialogSlots('dialog')(slot)
  return {
    ...dialog,
    popup: slot({
      ...dialog.popup,
      attrs: {
        ...dialog.popup.attrs,
        tabindex: (state: View, options: Options) => String(modelOf(state, options).tabIndex),
        style: (state: View, options: Options) => {
          const style = styleToString(modelOf(state, options).style)
          state.box.rendered = state.panel
          return `--nested-dialogs: ${state.nestedDialogs};${style}`
        },
        'data-dragging': (state: View, options: Options) => on(modelOf(state, options).dragging),
        'data-resizing': (state: View, options: Options) =>
          on(modelOf(state, options).resizing !== null),
        'data-maximized': (state: View, options: Options) =>
          on(modelOf(state, options).stage === 'maximized'),
        'data-minimized': (state: View, options: Options) =>
          on(modelOf(state, options).stage === 'minimized'),
        'data-topmost': (state: View, options: Options) => on(modelOf(state, options).topmost),
      },
      on: {
        ...dialog.popup.on,
        keydown: (event: Event, part: any) => {
          runtimeOf(part.api).controller.handleKeyDown(event as KeyboardEvent)
          dialog.popup.on.keydown(event, part)
        },
        keyup: (event: Event, part: any) =>
          runtimeOf(part.api).controller.handleKeyUp(event as KeyboardEvent),
      },
      bind: (el: Element, part: any) => runtimeOf(part.api).bindPopup(el as HTMLElement, part),
      state: (state: View, options: Options) => {
        const model = modelOf(state, options)
        return {
          ...dialog.popup.state(state),
          stage: model.stage,
          dragging: model.dragging,
          resizing: model.resizing !== null,
          topmost: model.topmost,
        }
      },
    }),
    body: slot({
      attrs: {
        hidden: (state: View, options: Options) =>
          on(modelOf(state, options).stage === 'minimized'),
      },
      bind: (el: Element, part: any) => runtimeOf(part.api).bindBody(el as HTMLElement, part),
      state: (state: View, options: Options) => ({ stage: modelOf(state, options).stage }),
    }),
    dragHandle: slot({
      attrs: {
        style: 'touch-action: none;user-select: none;-webkit-user-select: none;',
        'data-dragging': (state: View, options: Options) => on(modelOf(state, options).dragging),
        'data-disabled': (state: View, options: Options) =>
          on(modelOf(state, options).dragDisabled),
      },
      on: {
        pointerdown: (event: Event, part: any) =>
          runtimeOf(part.api).controller.handleDragHandlePointerDown(
            event as PointerEvent,
            part.el,
          ),
        dblclick: (event: Event, part: any) =>
          runtimeOf(part.api).controller.handleDragHandleDoubleClick(event as MouseEvent, part.el),
      },
      state: (state: View, options: Options) => {
        const model = modelOf(state, options)
        return { dragging: model.dragging, disabled: model.dragDisabled }
      },
    }),
    resizeHandle: slot({
      props: {
        position: /* @__PURE__ */ opt.value<FloatingPanelResizeHandlePosition>({ required: true }),
      },
      attrs: {
        'aria-hidden': 'true',
        style: 'touch-action: none;',
        'data-position': (_: View, __: Options, props: { position: string }) => props.position,
        'data-resizing': (state: View, options: Options, props: { position: string }) =>
          on(modelOf(state, options).resizing === props.position),
        'data-disabled': (state: View, options: Options) =>
          on(modelOf(state, options).resizeDisabled),
      },
      on: {
        pointerdown: (event: Event, part: any) =>
          runtimeOf(part.api).controller.handleResizeHandlePointerDown(
            event as PointerEvent,
            part.el,
            part.props.position,
          ),
      },
      state: (
        state: View,
        options: Options,
        props: { position: FloatingPanelResizeHandlePosition },
      ) => {
        const model = modelOf(state, options)
        return {
          position: props.position,
          resizing: model.resizing === props.position,
          disabled: model.resizeDisabled,
        }
      },
    }),
    maximize: toggleSlot(slot, 'maximize'),
    minimize: toggleSlot(slot, 'minimize'),
  }
}

/**
 * FloatingPanel as a primitive on the popup layer (01 · The primitive, Popup layer): Dialog's
 * parts in its `dialog` mode, never modal and never dismissed by a press outside, the Popup with
 * the panel's geometry, keys and stack, and the Body, DragHandle, ResizeHandle, Maximize and
 * Minimize. The runtime (`createFloatingPanelRuntime`) adds `FloatingPanelController` to Dialog's.
 */
export const floatingPanelPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'floating-panel',
  options: floatingPanelOptions,
  uses: [
    {
      name: 'popup',
      capability: {
        name: 'popup',
        slots: ['portal'],
        portal: 'portal',
        handle: 'handle',
        tree: false,
        nest: 'dialog',
      },
    },
  ],
  state: floatingPanelState,
  asleep: popupPrimitiveAsleep,
  api: /* @__PURE__ */ retainedRuntime((kernel) => createFloatingPanelRuntime(kernel)),
  slots: floatingPanelSlots,
})

/** The element each part renders as; the portal's node is the renderer's. */
export const floatingPanelTags = {
  trigger: 'button',
  portal: 'div',
  popup: 'div',
  backdrop: 'div',
  viewport: 'div',
  title: 'h2',
  description: 'p',
  close: 'button',
  body: 'div',
  dragHandle: 'div',
  resizeHandle: 'div',
  maximize: 'button',
  minimize: 'button',
} as const

/**
 * Controls a FloatingPanel imperatively and associates detached `FloatingPanel.Trigger` components with a
 * `FloatingPanel.Root`. Create one with `FloatingPanel.createHandle()` and pass it to the `handle` prop of the
 * root and of any triggers rendered outside of it.
 *
 * The imperative methods take effect only while a root using this handle is mounted; calls made
 * before a root attaches (or after it unmounts) are ignored.
 */
export class FloatingPanelHandle<Payload> extends DialogHandle<Payload> {
  // Nominal brand: makes this handle type distinct from `DialogHandle` and sibling handles so they
  // can't be passed interchangeably. Type-only; has no runtime presence.
  declare private readonly __floatingPanelBrand: never
}

/**
 * Creates a new handle to connect a FloatingPanel.Root with detached FloatingPanel.Trigger components.
 */
export function createFloatingPanelHandle<Payload>(): FloatingPanelHandle<Payload> {
  return new FloatingPanelHandle<Payload>()
}

export const floatingPanelTree: PartTree = {
  component: 'FloatingPanel',
  root: {
    part: 'Root',
    options: true,
    bind: { stage: 'stage' },
    handlers: { onStageChange: 'stage?' },
    children: [
      { part: 'Trigger', children: ['Open inspector'] },
      {
        part: 'Portal',
        children: [
          {
            part: 'Popup',
            children: [
              {
                part: 'DragHandle',
                children: [
                  { part: 'Title', children: ['Inspector'] },
                  {
                    part: 'Minimize',
                    children: [{ part: 'span', props: { 'aria-hidden': 'true' }, children: ['_'] }],
                  },
                  { part: 'Maximize', children: ['Full screen'] },
                  { part: 'Close', props: { 'aria-label': 'Close inspector' }, children: ['×'] },
                ],
              },
              {
                part: 'Body',
                children: [{ part: 'Description', children: ['Layers and properties'] }],
              },
              { part: 'ResizeHandle', props: { position: 'right' } },
              { part: 'ResizeHandle', props: { position: 'bottom-right' } },
            ],
          },
        ],
      },
    ],
  },
}
