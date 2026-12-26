import {
  REASONS,
  SignatureHistory,
  SignatureStrokeBuilder,
  createFieldFocusTracker,
  createSignaturePadChangeDetails,
  getLiveRegionProps,
  getSignatureExportLayout,
  getSignaturePadAnnouncement,
  getSignaturePadExportType,
  getSignaturePadFormValue,
  getSignaturePadKeyAction,
  getSignaturePadLabels,
  getSignaturePadStateText,
  getSignatureStrokePath,
  getSignatureStrokeWidths,
  getSignatureSVGDataURL,
  isSignatureEmpty,
  isSignaturePadActionUnavailable,
  isSignaturePadDirty,
  isSignaturePadRasterFormat,
  isSignaturePadValue,
  signatureToSVG,
  styleToString,
  toNativeEvent,
  toSignaturePadValue,
} from '@hamur/ui-core'
import type {
  Props,
  SignatureExportOptions,
  SignatureHistorySnapshot,
  SignaturePadAction,
  SignaturePadChangeDetails,
  SignaturePadChangeReason,
  SignaturePadFormat,
  SignaturePadLabels,
  SignaturePadValue,
  SignaturePointerType,
  SignatureSample,
  SignatureStroke,
  SignatureStrokeWidths,
} from '@hamur/ui-core'
import {
  defineOptions,
  definePrimitive,
  fieldControl,
  opt,
  pressable,
  ref,
} from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  AttrNames,
  FieldState,
  ResolvedOptions,
  PartTree,
} from '@hamur/ui-core/primitive/index'
import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { activeElement, closest, contains, getTarget } from '@hamur/ui-utils/shadowDom'
import {
  visuallyHidden,
  visuallyHiddenInput,
  visuallyHiddenInputPinned,
} from '@hamur/ui-utils/visuallyHidden'
import { warn } from '@hamur/ui-utils/warn'
import { FormResetListener } from './colorPicker'
import { getControlById } from './label'
import { LiveStatus } from './live-status'
import { Timeout } from './popups/timeout'
import type { FieldLike } from './primitive/fieldControl'
import { GroupFieldLink } from './primitive/groupField'
import type { GroupFieldInput, GroupFieldKind } from './primitive/groupField'

/**
 * The DOM glue of Signature Pad (`docs/design/log/signature-pad.md`, decision 53): the pointer
 * session (one stroke per pointer, a pen taking over from a touch, the coalesced samples, the
 * coordinates in the Control's padding box divided by its scale, capture, the end by release,
 * lost capture or a move with no button, the drop by cancel or Escape), the non-passive touch
 * listeners, the shortcuts, the history and its outside changes, the Field label press, the hidden
 * input and the raster form value, the form reset, the status region, the raster exports and the
 * development warnings. The adapters hold the value and the Field's state.
 */

export interface SignaturePadControllerParams {
  value: SignaturePadValue
  /** The uncontrolled starting value, restored by the form's `reset`. */
  defaultValue: SignaturePadValue
  disabled: boolean
  readOnly: boolean
  widths: SignatureStrokeWidths
  format: SignaturePadFormat
  labels: SignaturePadLabels
  /** The Field label's id. */
  labelId: string | undefined
  /**
   * Asks for a new value: calls `onValueChange`, then sets it unless canceled; returns whether it
   * was kept.
   */
  setValue(value: SignaturePadValue, details: SignaturePadChangeDetails): boolean
  /** The stroke in progress, the history or the drawing state changed. */
  onStateChange(): void
  /** Focus entered (`true`) or left (`false`) the Root. */
  onFocusChange?: ((focused: boolean) => void) | undefined
}

interface Session {
  pointerId: number
  pointerType: SignaturePointerType
  builder: SignatureStrokeBuilder
  left: number
  top: number
  scaleX: number
  scaleY: number
  borderLeft: number
  borderTop: number
  doc: Document
}

const EMPTY: SignaturePadValue = []

function toPointerType(pointerType: string): SignaturePointerType {
  return pointerType === 'pen' || pointerType === 'touch' ? pointerType : 'mouse'
}

export class SignaturePadController {
  private root: HTMLElement | null = null
  private control: HTMLElement | null = null
  private strokes: Element | null = null
  private label: HTMLElement | null = null
  private session: Session | null = null
  private readonly history = new SignatureHistory()
  private readonly status = new LiveStatus()
  private readonly formReset = new FormResetListener((event) => this.reset(event))
  private readonly nameTimeout = new Timeout()
  private removeControlListeners: (() => void) | null = null
  private focused = false
  private lastValue: SignaturePadValue | undefined = undefined
  private pending: { value: SignaturePadValue; before: SignatureHistorySnapshot } | null = null

  constructor(private readonly getParams: () => SignaturePadControllerParams) {}

  dispose() {
    this.endSession()
    this.setRootElement(null)
    this.setControlElement(null)
    this.setLabelElement(null)
    this.formReset.dispose()
    this.nameTimeout.clear()
  }

  private notify() {
    this.getParams().onStateChange()
  }

  private accepts() {
    const { disabled, readOnly } = this.getParams()
    return !disabled && !readOnly
  }

  /** The value with the changes made since the last render applied. */
  private currentValue() {
    return this.pending ? this.pending.value : this.getParams().value
  }

  // -------------------------------------------------------------------------------------------
  // Elements
  // -------------------------------------------------------------------------------------------

  /** Registers the Root: focus inside it is tracked, and leaving it is a blur. */
  setRootElement(element: HTMLElement | null) {
    if (element === this.root) {
      return
    }
    this.root?.removeEventListener('focusin', this.handleFocusIn)
    this.root?.removeEventListener('focusout', this.handleFocusOut)
    this.root = element
    element?.addEventListener('focusin', this.handleFocusIn)
    element?.addEventListener('focusout', this.handleFocusOut)
  }

  /** Registers the Control, whose touches are kept from scrolling the page. */
  setControlElement(element: HTMLElement | null) {
    if (element === this.control) {
      return
    }
    this.removeControlListeners?.()
    this.removeControlListeners = null
    this.control = element
    if (element) {
      const removeStart = addEventListener(element, 'touchstart', this.handleTouch, {
        passive: false,
      })
      const removeMove = addEventListener(element, 'touchmove', this.handleTouch, {
        passive: false,
      })
      this.removeControlListeners = () => {
        removeStart()
        removeMove()
      }
    }
  }

  getControlElement() {
    return this.control
  }

  setStrokesElement(element: Element | null) {
    this.strokes = element
  }

  setStatusElement(element: HTMLElement | null) {
    this.status.setStatusElement(element)
  }

  getStatusProps(): Props {
    return this.status.getStatusProps()
  }

  /** Watches the form of the hidden input, whose `reset` restores `defaultValue`. */
  syncInput(input: HTMLInputElement | null) {
    this.formReset.sync(input)
  }

  /** Focuses the Control without scrolling (a press, the label, the hidden input). */
  focusControl() {
    this.control?.focus({ preventScroll: true })
  }

  /** Follows the Field label: a press on it focuses the Control. */
  private syncLabel() {
    const { labelId } = this.getParams()
    const label = labelId && this.root ? getControlById(this.root, labelId) : null
    this.setLabelElement(label)
  }

  private setLabelElement(element: HTMLElement | null) {
    if (element === this.label) {
      return
    }
    this.label?.removeEventListener('click', this.handleLabelClick)
    this.label = element
    element?.addEventListener('click', this.handleLabelClick)
  }

  private handleLabelClick = (event: MouseEvent) => {
    const target = getTarget(event) as Element | null
    const control = target ? closest(target, 'button,input,select,textarea,a[href]') : null
    if (control && control !== this.label && contains(this.label, control)) {
      return
    }
    if (!this.getParams().disabled) {
      this.focusControl()
    }
  }

  private handleFocusIn = () => {
    if (this.focused) {
      return
    }
    this.focused = true
    this.getParams().onFocusChange?.(true)
  }

  private handleFocusOut = (event: FocusEvent) => {
    const root = this.root
    const related = event.relatedTarget as Element | null
    if (!root || (related && contains(root, related))) {
      return
    }
    if (related == null) {
      queueMicrotask(() => {
        if (this.root && !contains(this.root, activeElement(ownerDocument(this.root)))) {
          this.leave()
        }
      })
      return
    }
    this.leave()
  }

  private leave() {
    if (!this.focused) {
      return
    }
    this.focused = false
    this.getParams().onFocusChange?.(false)
  }

  // -------------------------------------------------------------------------------------------
  // State
  // -------------------------------------------------------------------------------------------

  /** The stroke in progress, or `null`. */
  getDrawingStroke(): SignatureStroke | null {
    return this.session ? this.session.builder.stroke : null
  }

  isDrawing() {
    return this.session != null
  }

  canUndo() {
    return this.history.canUndo
  }

  canRedo() {
    return this.history.canRedo
  }

  /**
   * After every render: a value the pad did not set empties the history (a change from outside),
   * a change the app did not apply takes its history step back, a pad that stopped taking input
   * drops the stroke in progress, and the label is followed.
   */
  sync() {
    const { value } = this.getParams()
    const pending = this.pending
    const undo = this.history.canUndo
    const redo = this.history.canRedo
    if (pending) {
      if (value !== pending.value) {
        if (value === this.lastValue) {
          this.history.restore(pending.before)
        } else {
          this.history.clear()
        }
      }
    } else if (this.lastValue !== undefined && value !== this.lastValue) {
      this.history.clear()
    }
    this.pending = null
    this.lastValue = value
    let changed = undo !== this.history.canUndo || redo !== this.history.canRedo
    if (this.session && !this.accepts()) {
      this.endSession()
      changed = true
    }
    this.syncLabel()
    if (changed) {
      this.notify()
    }
  }

  /**
   * Applies a step: `run` moves the history and returns the next value (`undefined` for none);
   * a canceled change puts the history back. Returns whether the value changed.
   */
  private step(
    reason: SignaturePadChangeReason,
    event: Event | undefined,
    run: (current: SignaturePadValue) => SignaturePadValue | undefined,
    announcement?: SignaturePadAction,
  ) {
    const current = this.currentValue()
    const before = this.history.snapshot()
    const next = run(current)
    if (next === undefined) {
      return false
    }
    const params = this.getParams()
    const details = createSignaturePadChangeDetails(reason, event)
    if (!params.setValue(next, details)) {
      this.history.restore(before)
      return false
    }
    this.pending = { value: next, before: this.pending ? this.pending.before : before }
    if (announcement) {
      this.status.announce(getSignaturePadAnnouncement(announcement, params.labels))
    }
    this.notify()
    return true
  }

  /** Clears the strokes, as one step; returns whether the value changed. */
  clear(reason: SignaturePadChangeReason, event?: Event | undefined) {
    if (!this.accepts()) {
      return false
    }
    return this.step(
      reason,
      event,
      (current) => {
        if (isSignatureEmpty(current)) {
          return undefined
        }
        this.history.push(current)
        return EMPTY
      },
      'clear',
    )
  }

  /** Goes back one step; returns whether the value changed. */
  undo(reason: SignaturePadChangeReason, event?: Event | undefined) {
    if (!this.accepts()) {
      return false
    }
    return this.step(reason, event, (current) => this.history.undo(current), 'undo')
  }

  /** Goes forward one undone step; returns whether the value changed. */
  redo(reason: SignaturePadChangeReason, event?: Event | undefined) {
    if (!this.accepts()) {
      return false
    }
    return this.step(reason, event, (current) => this.history.redo(current), 'redo')
  }

  private perform(action: SignaturePadAction, reason: SignaturePadChangeReason, event?: Event) {
    if (action === 'clear') {
      return this.clear(reason, event)
    }
    return action === 'undo' ? this.undo(reason, event) : this.redo(reason, event)
  }

  /** The form's `reset`: `defaultValue`, the stroke in progress dropped, the history emptied. */
  private reset(event: Event) {
    const hadSession = this.session != null
    this.endSession()
    const { defaultValue } = this.getParams()
    const unchanged = this.currentValue() === defaultValue
    const changed = !unchanged && this.step(REASONS.formReset, event, () => defaultValue)
    if (unchanged || changed) {
      this.history.clear()
      if (this.pending) {
        this.pending.before = this.history.snapshot()
      }
    }
    if (unchanged || changed || hadSession) {
      this.notify()
    }
  }

  // -------------------------------------------------------------------------------------------
  // Props
  // -------------------------------------------------------------------------------------------

  /** The Control's handlers: the press that starts a stroke and the shortcuts. */
  getControlProps(): Props {
    return {
      onPointerDown: this.handlePointerDown,
      onKeyDown: this.handleKeyDown,
    }
  }

  /** The click of Clear, Undo or Redo. */
  getButtonProps(action: SignaturePadAction): Props {
    const reason =
      action === 'clear'
        ? REASONS.clearPress
        : action === 'undo'
          ? REASONS.undoPress
          : REASONS.redoPress
    return {
      onClick: (event: any) => {
        this.perform(action, reason, toNativeEvent(event))
      },
    }
  }

  /** `actionsRef`'s `clear`, `undo` and `redo`, with reason `imperative-action`. */
  runAction(action: SignaturePadAction) {
    return this.perform(action, REASONS.imperativeAction)
  }

  private handleKeyDown = (event: any) => {
    if (!this.accepts()) {
      return
    }
    const native = toNativeEvent(event) as KeyboardEvent
    const action = getSignaturePadKeyAction(native, { drawing: this.session != null })
    if (action === 'none') {
      return
    }
    event.preventDefault()
    if (action === 'cancel-stroke') {
      event.stopPropagation()
      this.endSession()
      this.notify()
      return
    }
    this.perform(action, REASONS.keyboard, native)
  }

  private handleTouch = (event: TouchEvent) => {
    if (event.cancelable && this.accepts()) {
      event.preventDefault()
    }
  }

  // -------------------------------------------------------------------------------------------
  // The pointer session
  // -------------------------------------------------------------------------------------------

  private handlePointerDown = (event: any) => {
    const native = toNativeEvent(event) as PointerEvent
    const control = this.control
    if (!control || native.defaultPrevented || native.button !== 0 || !this.accepts()) {
      return
    }
    const pointerType = toPointerType(native.pointerType)
    if (this.session) {
      // A pen takes over from a touch: the palm under the pen started it.
      if (pointerType !== 'pen' || this.session.pointerType !== 'touch') {
        return
      }
      this.endSession()
    }
    // Keeps the press from moving focus to the body and from selecting text.
    native.preventDefault()
    this.focusControl()
    if (native.pointerId != null && typeof control.setPointerCapture === 'function') {
      try {
        control.setPointerCapture(native.pointerId)
      } catch {
        // A synthetic pointer has no active pointer to capture.
      }
    }
    const rect = control.getBoundingClientRect()
    const scaleX = control.offsetWidth > 0 && rect.width > 0 ? rect.width / control.offsetWidth : 1
    const scaleY =
      control.offsetHeight > 0 && rect.height > 0 ? rect.height / control.offsetHeight : 1
    const doc = ownerDocument(control)
    const session: Session = {
      pointerId: native.pointerId,
      pointerType,
      builder: new SignatureStrokeBuilder(),
      left: rect.left,
      top: rect.top,
      scaleX,
      scaleY,
      borderLeft: control.clientLeft,
      borderTop: control.clientTop,
      doc,
    }
    this.session = session
    session.builder.start(this.toSample(session, native, native.timeStamp))
    doc.addEventListener('pointermove', this.handlePointerMove)
    doc.addEventListener('pointerup', this.handlePointerUp)
    doc.addEventListener('pointercancel', this.handlePointerCancel)
    control.addEventListener('lostpointercapture', this.handleLostPointerCapture)
    this.notify()
  }

  private toSample(session: Session, event: PointerEvent, time: number): SignatureSample {
    return {
      x: (event.clientX - session.left) / session.scaleX - session.borderLeft,
      y: (event.clientY - session.top) / session.scaleY - session.borderTop,
      pressure: event.pressure,
      time,
      pointerType: session.pointerType,
    }
  }

  private handlePointerMove = (event: PointerEvent) => {
    const session = this.session
    if (!session || event.pointerId !== session.pointerId) {
      return
    }
    // Another element consumed the `pointerup`.
    if (event.buttons === 0) {
      this.commitSession(event)
      return
    }
    const coalesced =
      typeof event.getCoalescedEvents === 'function' ? event.getCoalescedEvents() : []
    const samples = coalesced.length > 0 ? coalesced : [event]
    let added = false
    for (const sample of samples) {
      const time =
        sample.timeStamp > 0 && sample.timeStamp <= event.timeStamp
          ? sample.timeStamp
          : event.timeStamp
      added = session.builder.add(this.toSample(session, sample, time)) || added
    }
    if (added) {
      this.notify()
    }
  }

  private handlePointerUp = (event: PointerEvent) => {
    if (this.session && event.pointerId === this.session.pointerId) {
      this.commitSession(event)
    }
  }

  private handleLostPointerCapture = (event: PointerEvent) => {
    if (this.session && event.pointerId === this.session.pointerId) {
      this.commitSession(event)
    }
  }

  private handlePointerCancel = (event: PointerEvent) => {
    if (this.session && event.pointerId === this.session.pointerId) {
      this.endSession()
      this.notify()
    }
  }

  /** Ends the session and appends its stroke, reason `draw`. */
  private commitSession(event: Event) {
    const session = this.session
    if (!session) {
      return
    }
    const stroke = session.builder.stroke
    this.endSession()
    const changed = this.step(REASONS.draw, event, (current) => {
      this.history.push(current)
      return [...current, stroke]
    })
    if (!changed) {
      this.notify()
    }
  }

  /** Ends the session without a stroke: listeners removed, capture released. */
  private endSession() {
    const session = this.session
    if (!session) {
      return
    }
    this.session = null
    const { doc } = session
    doc.removeEventListener('pointermove', this.handlePointerMove)
    doc.removeEventListener('pointerup', this.handlePointerUp)
    doc.removeEventListener('pointercancel', this.handlePointerCancel)
    const control = this.control
    if (control) {
      control.removeEventListener('lostpointercapture', this.handleLostPointerCapture)
      if (control.hasPointerCapture?.(session.pointerId)) {
        control.releasePointerCapture(session.pointerId)
      }
    }
  }

  // -------------------------------------------------------------------------------------------
  // Exports and the form value
  // -------------------------------------------------------------------------------------------

  /** The computed colour of the Strokes, `#000` before mount. */
  getInkColor() {
    const strokes = this.strokes
    if (!strokes) {
      return '#000'
    }
    return ownerWindow(strokes).getComputedStyle(strokes).color || '#000'
  }

  /** `options` over the rendered pad: the Control's padding box, the widths and the ink colour. */
  private getExportOptions(options: SignatureExportOptions | undefined): SignatureExportOptions {
    const { widths } = this.getParams()
    const control = this.control
    const result: SignatureExportOptions = {
      ...widths,
      width: control?.clientWidth,
      height: control?.clientHeight,
      color: this.getInkColor(),
    }
    if (options) {
      for (const key of Object.keys(options) as (keyof SignatureExportOptions)[]) {
        if (options[key] !== undefined) {
          ;(result as Record<string, unknown>)[key] = options[key]
        }
      }
    }
    return result
  }

  toSVG(options?: SignatureExportOptions | undefined) {
    return signatureToSVG(this.currentValue(), this.getExportOptions(options))
  }

  toDataURL(options?: SignatureExportOptions | undefined) {
    return signatureToDataURL(this.currentValue(), this.getExportOptions(options))
  }

  toBlob(options?: SignatureExportOptions | undefined) {
    return signatureToBlob(this.currentValue(), this.getExportOptions(options))
  }

  /**
   * The hidden input's value in `format` with the default export options and the rendered ink
   * colour: a raster encoding, which needs a mounted document, or the `svg` or `json` value.
   */
  getFormValue() {
    const { value, format, widths } = this.getParams()
    const color = this.getInkColor()
    if (isSignaturePadRasterFormat(format)) {
      return signatureToDataURL(value, {
        ...widths,
        color,
        type: getSignaturePadExportType(format),
      })
    }
    return getSignaturePadFormValue(value, format, { ...widths, color })
  }

  // -------------------------------------------------------------------------------------------
  // Development warnings
  // -------------------------------------------------------------------------------------------

  /**
   * Call after every commit with whatever names the Control (a Field label id, `aria-label`,
   * `aria-labelledby`). Warns (development only) when nothing does, after a tick, so a Field label
   * that registers after the first commit counts.
   */
  checkName(accessibleName: unknown) {
    if (process.env.NODE_ENV === 'production') {
      return
    }
    if (accessibleName) {
      this.nameTimeout.clear()
      return
    }
    this.nameTimeout.start(0, () => warn(NAME_WARNING))
  }

  /** Warns (development only) when no Strokes is rendered inside the Control. */
  checkParts() {
    if (process.env.NODE_ENV === 'production') {
      return
    }
    if (this.control && !(this.strokes && contains(this.control, this.strokes))) {
      warn(STROKES_WARNING)
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Part props
// ---------------------------------------------------------------------------------------------

/** The Control's style: a box for the Strokes, no browser gesture, no selection or callout. */
export function getSignaturePadControlStyle(): Record<string, string> {
  return {
    position: 'relative',
    touchAction: 'none',
    userSelect: 'none',
    WebkitUserSelect: 'none',
    WebkitTouchCallout: 'none',
  }
}

/** The Strokes `svg`: hidden from assistive technology, over the Control, clipped by it. */
export function getSignaturePadStrokesProps(): Props {
  return {
    'aria-hidden': true,
    focusable: 'false',
    style: {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      width: '100%',
      height: '100%',
      overflow: 'hidden',
      pointerEvents: 'none',
    },
  }
}

// ---------------------------------------------------------------------------------------------
// Raster exports
// ---------------------------------------------------------------------------------------------

/**
 * Draws the export into an offscreen canvas: each stroke's path data through `Path2D`, at
 * `scale`, over `background`. `null` for an empty value or without a canvas.
 */
function drawSignature(value: SignaturePadValue, options: SignatureExportOptions) {
  const layout = getSignatureExportLayout(value, options)
  const doc = typeof document === 'undefined' ? null : document
  const win = doc?.defaultView as (Window & typeof globalThis) | null | undefined
  if (!layout || !doc || typeof win?.Path2D !== 'function') {
    return null
  }
  const canvas = doc.createElement('canvas')
  canvas.width = Math.max(1, Math.round(layout.width))
  canvas.height = Math.max(1, Math.round(layout.height))
  const context = canvas.getContext('2d')
  if (!context) {
    return null
  }
  const { box } = layout
  if (box.width > 0 && box.height > 0) {
    context.scale(canvas.width / box.width, canvas.height / box.height)
  }
  context.translate(-box.x, -box.y)
  if (layout.background) {
    context.fillStyle = layout.background
    context.fillRect(box.x, box.y, box.width, box.height)
  }
  context.fillStyle = layout.color
  for (const d of layout.paths) {
    // oxlint-disable-next-line unicorn/no-array-fill-with-reference-type -- a canvas, not an array
    context.fill(new win.Path2D(d))
  }
  return canvas
}

/**
 * The strokes as a `data:` URL: a raster image through an offscreen canvas, or the SVG for
 * `image/svg+xml`. A raster type the browser cannot encode is PNG. `''` for an empty value, or
 * where there is no canvas.
 */
export function signatureToDataURL(
  value: SignaturePadValue,
  options: SignatureExportOptions = {},
): string {
  const type = options.type ?? 'image/png'
  if (type === 'image/svg+xml') {
    return getSignatureSVGDataURL(signatureToSVG(value, options))
  }
  const canvas = drawSignature(value, options)
  return canvas ? canvas.toDataURL(type, options.quality ?? 0.92) : ''
}

/** The strokes as a `Blob` of `type`; `null` for an empty value, or where there is no canvas. */
export function signatureToBlob(
  value: SignaturePadValue,
  options: SignatureExportOptions = {},
): Promise<Blob | null> {
  const type = options.type ?? 'image/png'
  if (type === 'image/svg+xml') {
    const svg = signatureToSVG(value, options)
    return Promise.resolve(svg === '' ? null : new Blob([svg], { type }))
  }
  const canvas = drawSignature(value, options)
  if (!canvas) {
    return Promise.resolve(null)
  }
  return new Promise((resolve) => {
    canvas.toBlob(resolve, type, options.quality ?? 0.92)
  })
}

// ---------------------------------------------------------------------------------------------
// Development warnings
// ---------------------------------------------------------------------------------------------

const NAME_WARNING =
  '<SignaturePad.Control> has no accessible name, so screen readers announce a signature pad ' +
  'without saying what it is for. Place the <SignaturePad.Root> in a <Field.Root> with a ' +
  '<Field.Label>, or give the Control `aria-label` or `aria-labelledby`.'

const STROKES_WARNING =
  '<SignaturePad.Control> holds no <SignaturePad.Strokes>, so nothing drawn is shown. ' +
  'Render a <SignaturePad.Strokes> inside the Control.'

/**
 * Warns (development only) when `minStrokeWidth` is greater than `maxStrokeWidth` (they are
 * swapped) and when `value` or `defaultValue` is not an array of strokes (no strokes are shown).
 */
export function checkSignaturePadProps(options: {
  value: unknown
  defaultValue: unknown
  minStrokeWidth: number | undefined
  maxStrokeWidth: number | undefined
}) {
  if (process.env.NODE_ENV === 'production') {
    return
  }
  const { minStrokeWidth, maxStrokeWidth } = options
  if (minStrokeWidth != null && maxStrokeWidth != null && minStrokeWidth > maxStrokeWidth) {
    warn(
      '<SignaturePad.Root> received a `minStrokeWidth` greater than its `maxStrokeWidth`, so the ' +
        'two are swapped. Pass the thinner width as `minStrokeWidth`.',
    )
  }
  for (const prop of ['value', 'defaultValue'] as const) {
    const given = options[prop]
    if (given !== undefined && !isSignaturePadValue(given)) {
      warn(
        `<SignaturePad.Root> received a \`${prop}\` that is not an array of strokes, so no ` +
          'strokes are shown. Pass the strokes the pad gave `onValueChange` (an image is not ' +
          'strokes: show it with an `img`).',
      )
    }
  }
}

export function warnSignaturePadPartOutsideRoot(part: string) {
  if (process.env.NODE_ENV === 'production') {
    return
  }
  warn(
    `<SignaturePad.${part}> must be placed within <SignaturePad.Root>. ` +
      'It acts on the strokes of its Root, so outside one it does nothing.',
  )
}

// ---------------------------------------------------------------------------------------------
// The primitive
// ---------------------------------------------------------------------------------------------
/** `actionsRef`'s object: clear, undo and redo (each returns whether the strokes changed) and export. */
export interface SignaturePadActions {
  clear(): boolean
  undo(): boolean
  redo(): boolean
  toSVG(options?: SignatureExportOptions): string
  toDataURL(options?: SignatureExportOptions): string
  toBlob(options?: SignatureExportOptions): Promise<Blob | null>
}

const signaturePadOptions = /* @__PURE__ */ defineOptions({
  // Not a controlled key: a `defaultValue` the app changes later is ignored without an error.
  value: /* @__PURE__ */ opt.value<SignaturePadValue | undefined>({
    doc: 'The strokes. Use when controlled.',
  }),
  defaultValue: /* @__PURE__ */ opt.value<SignaturePadValue | undefined>({
    doc: 'The strokes when the component is initially rendered. Use when uncontrolled.',
  }),
  onValueChange: /* @__PURE__ */ opt.callback<
    (value: SignaturePadValue, details: SignaturePadChangeDetails) => void
  >({ doc: 'Event handler called once per stroke, Clear, Undo, Redo, shortcut and reset.' }),
  minStrokeWidth: /* @__PURE__ */ opt.number({
    default: 1,
    doc: 'The ink width in CSS pixels at pressure 0.',
  }),
  maxStrokeWidth: /* @__PURE__ */ opt.number({
    default: 3,
    doc: 'The ink width in CSS pixels at pressure 1.',
  }),
  format: /* @__PURE__ */ opt.enum(['png', 'jpeg', 'webp', 'svg', 'json'] as const, {
    default: 'png',
    doc: 'What the hidden input submits.',
  }),
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the component should ignore user interaction.',
  }),
  readOnly: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the user should be unable to change the strokes.',
  }),
  required: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether a signature is required before submitting a form.',
  }),
  name: /* @__PURE__ */ opt.string({ doc: 'Identifies the field when a form is submitted.' }),
  form: /* @__PURE__ */ opt.string({ doc: 'Identifies the form that owns the hidden input.' }),
  actionsRef: /* @__PURE__ */ opt.value<{ current: SignaturePadActions | null } | undefined>({
    doc: 'A ref to clear, undo, redo and export from the app.',
  }),
  labels: /* @__PURE__ */ opt.value<Partial<SignaturePadLabels> | undefined>({
    doc: "The texts: the role description, the state texts, the buttons' names and the announcements.",
  }),
  /** The instance of parts rendered outside a Root: they do nothing, and warn once bound. */
  outside: /* @__PURE__ */ opt.boolean({ internal: true }),
})

export type SignaturePadOptions = ResolvedOptions<typeof signaturePadOptions>

export interface SignaturePadView {
  /** The uncontrolled strokes, from `defaultValue` when the instance was made. */
  readonly uncontrolled: unknown
  /** Raised by every change of the stroke in progress and the history. */
  readonly revision: number
  readonly drawing: boolean
  readonly canUndo: boolean
  readonly canRedo: boolean
  /** Whether focus is inside the Root. */
  readonly focused: boolean
  /** The raster form value, written once mounted. */
  readonly rasterValue: string
  /** The ink colour the `svg` form value uses, read once mounted. */
  readonly inkColor: string
  readonly field: FieldState
}

/** What an instance keeps across a rebuilt api: the controller and its derived inputs. */
interface SignaturePadRuntime {
  controller?: SignaturePadController
  labelId?: string | undefined
  widths?: [number, number, SignatureStrokeWidths]
  labels?: [Partial<SignaturePadLabels> | undefined, SignaturePadLabels]
  focus?: [unknown, (focused: boolean) => void]
  paths?: [SignaturePadValue, SignatureStrokeWidths, string[]]
}

const runtimes = new WeakMap<AnyInstance, SignaturePadRuntime>()
const runtimeOf = (instance: AnyInstance) => {
  let runtime = runtimes.get(instance)
  if (!runtime) runtimes.set(instance, (runtime = {}))
  return runtime
}
const view = (instance: AnyInstance) =>
  [instance.state as unknown as SignaturePadView, instance.options as SignaturePadOptions] as const

/** The strokes: the controlled `value`, else the pad's own; not an array of strokes is none. */
export const getSignaturePadValue = (state: SignaturePadView, options: SignaturePadOptions) =>
  toSignaturePadValue(options.value !== undefined ? options.value : state.uncontrolled)

const isDisabled = (state: SignaturePadView, options: SignaturePadOptions) =>
  Boolean(options.outside || state.field.disabled || options.disabled)

const widthsOf = (instance: AnyInstance) => {
  const runtime = runtimeOf(instance)
  const { minStrokeWidth, maxStrokeWidth } = instance.options as SignaturePadOptions
  if (
    !runtime.widths ||
    runtime.widths[0] !== minStrokeWidth ||
    runtime.widths[1] !== maxStrokeWidth
  ) {
    runtime.widths = [
      minStrokeWidth,
      maxStrokeWidth,
      getSignatureStrokeWidths({ minStrokeWidth, maxStrokeWidth }),
    ]
  }
  return runtime.widths[2]
}

const labelsOf = (instance: AnyInstance) => {
  const runtime = runtimeOf(instance)
  const { labels } = instance.options as SignaturePadOptions
  if (!runtime.labels || runtime.labels[0] !== labels) {
    runtime.labels = [labels, getSignaturePadLabels(labels)]
  }
  return runtime.labels[1]
}

/** The strokes as path data, the stroke in progress last (`drawing`); none on the server. */
export function getSignaturePadPaths(instance: AnyInstance): {
  paths: string[]
  drawing: string | null
} {
  const runtime = runtimeOf(instance)
  const value = getSignaturePadValue(...view(instance))
  const widths = widthsOf(instance)
  if (!runtime.paths || runtime.paths[0] !== value || runtime.paths[1] !== widths) {
    runtime.paths = [value, widths, value.map((stroke) => getSignatureStrokePath(stroke, widths))]
  }
  const stroke = runtime.controller?.getDrawingStroke()
  return {
    paths: runtime.paths[2],
    drawing: stroke ? getSignatureStrokePath(stroke, widths) : null,
  }
}

/** The Control's state text ("Empty" or "Signed", and "Required"), which describes it. */
export const getSignaturePadControlText = (state: SignaturePadView, options: SignaturePadOptions) =>
  getSignaturePadStateText({
    empty: isSignatureEmpty(getSignaturePadValue(state, options)),
    required: options.required,
    labels: getSignaturePadLabels(options.labels),
  })

export interface SignaturePadApi {
  readonly controller: SignaturePadController
  /** Asks for new strokes: `onValueChange`, then the write unless canceled or controlled. */
  setValue(value: SignaturePadValue, details: SignaturePadChangeDetails): boolean
  /** Copies the controller's drawing state and history into the state. */
  refresh(): void
  /** Focus entered or left the Root: the state, the Field's focus, touch and blur validation. */
  focusChanged(focused: boolean): void
  /** The Field's focus is given up and taken again (the pad became disabled or enabled). */
  refocus(root: Element): void
  /** Writes the raster form value or the ink colour after a commit that changed what they read. */
  syncForm(): void
  /** The Field's setters and validation (`fieldControl`'s api). */
  fieldScope(): unknown
}

function controllerOf(instance: AnyInstance) {
  const runtime = runtimeOf(instance)
  if (runtime.controller) return runtime.controller
  const api = () => instance.api as unknown as SignaturePadApi
  runtime.controller = new SignaturePadController(() => {
    const [state, options] = view(instance)
    return {
      value: getSignaturePadValue(state, options),
      defaultValue: toSignaturePadValue(options.defaultValue ?? EMPTY),
      disabled: isDisabled(state, options),
      readOnly: options.readOnly,
      widths: widthsOf(instance),
      format: options.format,
      labels: labelsOf(instance),
      labelId: runtime.labelId,
      setValue: (next, details) => api().setValue(next, details),
      onStateChange: () => api().refresh(),
      onFocusChange: (focused) => api().focusChanged(focused),
    }
  })
  return runtime.controller
}

const SIGNATURE_PAD_FIELD: GroupFieldKind = {
  value: (instance) => getSignaturePadValue(...view(instance)),
  registration: (instance, _, disabled) => ({ enabled: !disabled, name: view(instance)[1].name }),
  formValue: (value) => value,
  filled: (value) => !isSignatureEmpty(value as SignaturePadValue),
  dirty: (value, initial) => isSignaturePadDirty(value as SignaturePadValue, initial),
  fillsOnMount: true,
  clearsControlId: false,
  errorsName: (instance, field) => field.name ?? view(instance)[1].name,
  control: (instance) => runtimes.get(instance)?.controller?.getControlElement() ?? null,
}

/**
 * A Signature Pad's side of its Field (`GroupFieldLink`): the Root registers the strokes and the
 * Control is the Field's control. Each commit also gives the controller the Field label, runs its
 * `sync`, and writes the form value a raster `format` or the `svg` ink colour needs.
 */
export class SignaturePadFieldLink extends GroupFieldLink {
  constructor(instance: AnyInstance) {
    super(instance, SIGNATURE_PAD_FIELD)
  }

  override write(input: GroupFieldInput) {
    runtimeOf(this.instance).labelId = input.labelable.labelId
    super.write(input)
  }

  override sync(next: GroupFieldInput) {
    super.sync(next)
    controllerOf(this.instance).sync()
    ;(this.instance.api as unknown as SignaturePadApi).syncForm()
  }
}

const flag = (value: unknown) => (value ? '' : undefined)

/** The attributes of the Root, the Control, the Strokes and the Guide. */
const stateAttrs = {
  'data-disabled': (state: SignaturePadView, options: SignaturePadOptions) =>
    flag(isDisabled(state, options)),
  'data-empty': (state: SignaturePadView, options: SignaturePadOptions) =>
    flag(isSignatureEmpty(getSignaturePadValue(state, options))),
  'data-drawing': (state: SignaturePadView) => flag(state.drawing),
  'data-readonly': (_: SignaturePadView, options: SignaturePadOptions) => flag(options.readOnly),
  'data-required': (_: SignaturePadView, options: SignaturePadOptions) => flag(options.required),
  'data-filled': (state: SignaturePadView, options: SignaturePadOptions) =>
    flag(!isSignatureEmpty(getSignaturePadValue(state, options))),
  'data-focused': (state: SignaturePadView) => flag(state.field.focused || state.focused),
}

/** The state of the Root, the Control, the Strokes and the Guide. */
const partState = (state: SignaturePadView, options: SignaturePadOptions) => {
  const empty = isSignatureEmpty(getSignaturePadValue(state, options))
  return {
    disabled: isDisabled(state, options),
    touched: state.field.touched,
    dirty: state.field.dirty,
    valid: state.field.valid,
    filled: !empty,
    focused: state.field.focused || state.focused,
    empty,
    drawing: state.drawing,
    readOnly: options.readOnly,
    required: options.required,
  }
}

/**
 * The Control's `aria-describedby`: its state text, then the Field's description (the Field's
 * validation props, as the Control's own description comes first).
 */
const controlDescribedBy = {
  '~names': ['aria-describedby'],
  // The parts it names, so the renderers give them ids (rule 13); both are optional here.
  '~ref': 'stateText',
  '~refs': ['stateText', 'fieldDescription'],
  compute: () => ({}),
  '~eval': (
    out: Record<string, string | undefined>,
    name: string,
    _entry: object,
    owner: {
      ids?: { resolve(target: string, key: unknown, tracker: unknown): string | undefined }
    },
    _state: SignaturePadView,
    _options: SignaturePadOptions,
    _props: unknown,
    tracker: unknown,
  ) => {
    const ids = [
      owner.ids?.resolve('stateText', undefined, tracker),
      owner.ids?.resolve('fieldDescription', undefined, tracker),
    ].filter(Boolean)
    out[name] = ids.length ? ids.join(' ') : undefined
  },
} as unknown as AttrNames<SignaturePadView, SignaturePadOptions, object>

type ButtonAction = SignaturePadAction
const PART_NAMES = { clear: 'Clear', undo: 'Undo', redo: 'Redo' } as const

const isUnavailable = (
  action: ButtonAction,
  state: SignaturePadView,
  options: SignaturePadOptions,
) =>
  Boolean(options.outside) ||
  isSignaturePadActionUnavailable({
    action,
    empty: isSignatureEmpty(getSignaturePadValue(state, options)),
    canUndo: state.canUndo,
    canRedo: state.canRedo,
    disabled: isDisabled(state, options),
    readOnly: options.readOnly,
  })

interface ButtonProps {
  nativeButton?: boolean
  focusableWhenDisabled?: boolean
}

const buttonPressable = (action: ButtonAction) =>
  /* @__PURE__ */ pressable({
    slot: action,
    disabled: (state: SignaturePadView, options: SignaturePadOptions) =>
      isUnavailable(action, state, options),
    native: (_: SignaturePadOptions, props: ButtonProps) => props.nativeButton ?? true,
    focusableWhenDisabled: (_: SignaturePadOptions, props: ButtonProps) =>
      props.focusableWhenDisabled ?? true,
  })

function buttonSlot(action: ButtonAction) {
  return {
    props: {
      nativeButton: /* @__PURE__ */ opt.boolean({
        default: true,
        doc: 'Whether the component renders a native `<button>` element when replacing it via the `render` prop.',
      }),
      focusableWhenDisabled: /* @__PURE__ */ opt.boolean({
        default: true,
        doc: 'Whether the button stays focusable while unavailable, so focus stays on it after a press.',
      }),
    },
    attrs: {
      'aria-label': (_: SignaturePadView, options: SignaturePadOptions) =>
        getSignaturePadLabels(options.labels)[action],
      'aria-labelledby': /* @__PURE__ */ ref([action, 'fieldLabel']),
      // `aria-disabled="false"` is left out.
      'aria-disabled': (state: SignaturePadView, options: SignaturePadOptions) =>
        isUnavailable(action, state, options) ? 'true' : undefined,
      'data-disabled': (state: SignaturePadView, options: SignaturePadOptions) =>
        flag(isUnavailable(action, state, options)),
    },
    press: ({ api, options }: { api: unknown; options: unknown }, event: Event) => {
      if ((options as SignaturePadOptions).outside) return
      ;(api as SignaturePadApi).controller.getButtonProps(action).onClick(event)
    },
    bind: (_: Element, part: { options: unknown }) => {
      if ((part.options as SignaturePadOptions).outside)
        warnSignaturePadPartOutsideRoot(PART_NAMES[action])
    },
    state: (state: SignaturePadView, options: SignaturePadOptions) => ({
      disabled: isUnavailable(action, state, options),
    }),
  }
}

/** Warns once bound when the part is rendered outside a Root. */
const outsideCheck =
  (part: string) =>
  (_: Element, context: { options: unknown }): undefined => {
    if ((context.options as SignaturePadOptions).outside) warnSignaturePadPartOutsideRoot(part)
    return undefined
  }

const style = (record: Record<string, unknown>) => /* @__PURE__ */ styleToString(record)
const CONTROL_STYLE = /* @__PURE__ */ style(getSignaturePadControlStyle())
const STROKES_STYLE = /* @__PURE__ */ style(
  getSignaturePadStrokesProps().style as Record<string, unknown>,
)
const HIDDEN_STYLE = /* @__PURE__ */ style(visuallyHidden as Record<string, unknown>)
const INPUT_STYLE = /* @__PURE__ */ style(visuallyHiddenInput as Record<string, unknown>)
const PINNED_STYLE = /* @__PURE__ */ style(visuallyHiddenInputPinned as Record<string, unknown>)

/** The hidden input's value: the raster value once mounted, else the `svg` or `json` value. */
const formValueOf = (state: SignaturePadView, options: SignaturePadOptions) =>
  isSignaturePadRasterFormat(options.format)
    ? state.rasterValue
    : getSignaturePadFormValue(getSignaturePadValue(state, options), options.format, {
        ...getSignatureStrokeWidths(options),
        color: state.inkColor,
      })

/**
 * Signature Pad as a primitive (01 · The primitive): a surface drawn on with a mouse, a finger or
 * a pen (the Control, holding the Strokes, a Guide and its visually hidden state text), and
 * Clear, Undo and Redo. `SignaturePadController` is its runtime: the pointer session, the touch
 * listeners, the shortcuts, the history, the label press, the form reset, the status region, the
 * exports and the development warnings. The Root is its Field's control
 * (`SignaturePadFieldLink`), the Control being the element a Form focuses. The renderer renders
 * the hidden input (`hiddenInput`, which the Field validates and which submits the form value) as
 * the Root's last child, the `stateText` as the Control's last child, and the `status` region as
 * the Root's next sibling. Parts rendered outside a Root render on an instance whose `outside`
 * option is set.
 */
export const signaturePadPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'signature-pad',
  options: signaturePadOptions,
  uses: [
    /* @__PURE__ */ fieldControl({
      slot: 'control',
      input: 'hiddenInput',
      parts: ['root', 'strokes', 'guide'],
      value: (state: SignaturePadView, options: SignaturePadOptions) =>
        getSignaturePadValue(state, options),
      labelable: () => 'root',
      disabled: isDisabled,
    }),
    buttonPressable('clear'),
    buttonPressable('undo'),
    buttonPressable('redo'),
  ],
  state: (options) => ({
    uncontrolled: (options.defaultValue ?? EMPTY) as unknown,
    revision: 0,
    drawing: false,
    canUndo: false,
    canRedo: false,
    focused: false,
    rasterValue: '',
    inkColor: '#000',
  }),
  api: (context): Omit<SignaturePadApi, 'fieldScope'> => {
    const { instance } = context
    const controller = controllerOf(instance)
    let formKey: unknown[] | undefined
    const field = () =>
      (instance.api as unknown as SignaturePadApi).fieldScope() as FieldLike | undefined
    const track = (focused: boolean) => {
      const scope = field()
      if (!scope) return
      const runtime = runtimeOf(instance)
      if (runtime.focus?.[0] !== scope.focusOwnerRef) {
        runtime.focus = [
          scope.focusOwnerRef,
          createFieldFocusTracker(
            () => isDisabled(...view(instance)),
            scope.focusOwnerRef as never,
            (next) => field()?.setFocused(next),
          ),
        ]
      }
      runtime.focus[1](focused)
    }
    return {
      controller,
      setValue(next, details) {
        const options = view(instance)[1]
        options.onValueChange?.(next, details)
        if (details.isCanceled) return false
        if (options.value === undefined) context.set('uncontrolled', next)
        return true
      },
      refresh() {
        instance.batch(() => {
          context.set('drawing', controller.isDrawing())
          context.set('canUndo', controller.canUndo())
          context.set('canRedo', controller.canRedo())
          context.set('revision', context.state.revision + 1)
        })
      },
      focusChanged(focused) {
        context.set('focused', focused)
        if (focused) {
          track(true)
          return
        }
        const scope = field()
        scope?.setTouched(true)
        track(false)
        if (scope?.validationMode === 'onBlur') {
          scope.validation.commit(getSignaturePadValue(...view(instance)))
        }
      },
      refocus(root) {
        track(false)
        if (activeElement(ownerDocument(root)) === root) track(true)
      },
      syncForm() {
        const [state, options] = view(instance)
        const raster = isSignaturePadRasterFormat(options.format)
        const key = [
          raster,
          options.format,
          getSignaturePadValue(state, options),
          widthsOf(instance),
        ]
        if (formKey && key.every((part, index) => Object.is(part, formKey![index]))) return
        formKey = key
        if (raster) {
          context.set('rasterValue', controller.getFormValue())
        } else if (options.format === 'svg') {
          context.set('inkColor', controller.getInkColor())
        }
      },
    }
  },
  slots: (slot) => ({
    root: slot({
      attrs: stateAttrs,
      bind: (el, part) => {
        const options = () => part.options as SignaturePadOptions
        if (options().outside) return undefined
        const api = part.api as unknown as SignaturePadApi
        const { controller } = api
        const checks = new Timeout()
        let actions: SignaturePadOptions['actionsRef']
        let disabled = isDisabled(part.state as SignaturePadView, options())
        let checked: unknown[] | undefined
        controller.setRootElement(el as HTMLElement)
        const sync = () => {
          const current = options()
          if (actions !== current.actionsRef) {
            if (actions) actions.current = null
            actions = current.actionsRef
            if (actions) {
              actions.current = {
                clear: () => controller.runAction('clear'),
                undo: () => controller.runAction('undo'),
                redo: () => controller.runAction('redo'),
                toSVG: (exported) => controller.toSVG(exported),
                toDataURL: (exported) => controller.toDataURL(exported),
                toBlob: (exported) => controller.toBlob(exported),
              }
            }
          }
          const next = isDisabled(part.state as SignaturePadView, current)
          if (next !== disabled) {
            disabled = next
            api.refocus(el)
          }
          if (process.env.NODE_ENV !== 'production') {
            const props = [
              current.value,
              current.defaultValue,
              current.minStrokeWidth,
              current.maxStrokeWidth,
            ]
            if (!checked || props.some((prop, index) => !Object.is(prop, checked![index]))) {
              checked = props
              checkSignaturePadProps({
                value: current.value,
                defaultValue: current.defaultValue,
                minStrokeWidth: current.minStrokeWidth,
                maxStrokeWidth: current.maxStrokeWidth,
              })
            }
            checks.start(0, () => controller.checkParts())
          }
        }
        sync()
        const stop = part.watchProps?.(sync)
        return () => {
          stop?.()
          checks.clear()
          if (actions) actions.current = null
          controller.dispose()
        }
      },
      state: partState,
    }),
    control: slot({
      attrs: {
        role: 'application',
        tabindex: (state, options) => (isDisabled(state, options) ? undefined : '0'),
        'aria-roledescription': (_, options) =>
          getSignaturePadLabels(options.labels).roleDescription,
        'aria-describedby': controlDescribedBy,
        'aria-disabled': (state, options) =>
          isDisabled(state, options) || options.readOnly ? 'true' : undefined,
        style: CONTROL_STYLE,
        ...stateAttrs,
      },
      on: {
        pointerdown(event, { api, options }) {
          if ((options as SignaturePadOptions).outside) return
          ;(api as SignaturePadApi).controller.getControlProps().onPointerDown(event)
        },
        keydown(event, { api, options }) {
          if ((options as SignaturePadOptions).outside) return
          ;(api as SignaturePadApi).controller.getControlProps().onKeyDown(event)
        },
      },
      bind: (el, part) => {
        if ((part.options as SignaturePadOptions).outside) {
          warnSignaturePadPartOutsideRoot('Control')
          return undefined
        }
        const { controller } = part.api as unknown as SignaturePadApi
        controller.setControlElement(el as HTMLElement)
        // Whatever names the Control once rendered: the Field label, `aria-labelledby` or `aria-label`.
        const check = () =>
          controller.checkName(
            el.getAttribute('aria-labelledby') || el.getAttribute('aria-label') || undefined,
          )
        check()
        const stop = part.watchProps?.(check)
        return () => {
          stop?.()
          controller.setControlElement(null)
        }
      },
      state: partState,
    }),
    stateText: slot({
      attrs: { style: HIDDEN_STYLE },
      present: (_, options) => !options.outside,
    }),
    strokes: slot({
      attrs: {
        'aria-hidden': 'true',
        focusable: 'false',
        style: STROKES_STYLE,
        ...stateAttrs,
      },
      bind: (el, part) => {
        if ((part.options as SignaturePadOptions).outside) {
          warnSignaturePadPartOutsideRoot('Strokes')
          return undefined
        }
        const { controller } = part.api as unknown as SignaturePadApi
        controller.setStrokesElement(el)
        return () => controller.setStrokesElement(null)
      },
      state: partState,
    }),
    guide: slot({
      attrs: { 'aria-hidden': 'true', ...stateAttrs },
      bind: outsideCheck('Guide'),
      state: partState,
    }),
    clear: slot(buttonSlot('clear')),
    undo: slot(buttonSlot('undo')),
    redo: slot(buttonSlot('redo')),
    hiddenInput: slot({
      attrs: {
        value: formValueOf,
        name: (state, options) => state.field.name ?? options.name,
        form: (_, options) => options.form,
        required: (_, options) => flag(options.required),
        readonly: (_, options) => flag(options.readOnly),
        disabled: (state, options) => flag(isDisabled(state, options)),
        tabindex: '-1',
        'aria-hidden': 'true',
        style: (state, options) =>
          (state.field.name ?? options.name) ? INPUT_STYLE : PINNED_STYLE,
      },
      on: {
        focus(_, { api }) {
          ;(api as SignaturePadApi).controller.focusControl()
        },
        invalid(_, { el }) {
          ;(el as HTMLElement).style.width = '1px'
          ;(el as HTMLElement).style.height = '1px'
        },
      },
      bind: (el, part) => {
        const { controller } = part.api as unknown as SignaturePadApi
        const sync = () => controller.syncInput(el as HTMLInputElement)
        sync()
        const stop = part.watchProps?.(sync)
        return () => {
          stop?.()
          controller.syncInput(null)
        }
      },
    }),
    // `fieldControl`'s references, named here so the parts' `ref` entries type-check (rule 13).
    fieldLabel: slot({ present: () => false }),
    fieldDescription: slot({ present: () => false }),
    status: slot({
      attrs: {
        ...(getLiveRegionProps('polite') as Record<string, string>),
        'aria-atomic': 'true',
        style: HIDDEN_STYLE,
      },
      bind: (el, part) => {
        const { controller } = part.api as unknown as SignaturePadApi
        controller.setStatusElement(el as HTMLElement)
        return () => controller.setStatusElement(null)
      },
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const signaturePadTags = {
  root: 'div',
  control: 'div',
  stateText: 'span',
  strokes: 'svg',
  guide: 'div',
  clear: 'button',
  undo: 'button',
  redo: 'button',
  hiddenInput: 'input',
  status: 'div',
} as const

export const signaturePadTree: PartTree = {
  component: 'SignaturePad',
  root: {
    part: 'Field.Root',
    when: 'field',
    children: [
      { part: 'Field.Label', children: ['Signature'] },
      {
        part: 'Root',
        keep: true,
        options: true,
        props: { name: 'signature' },
        bind: { value: 'value' },
        handlers: { onValueChange: 'value?' },
        children: [
          {
            part: 'Control',
            bind: { 'aria-label': { when: '!field', value: 'Signature' } },
            children: [{ part: 'Guide', children: ['Sign here'] }, { part: 'Strokes' }],
          },
          { part: 'Clear', children: ['Clear'] },
          { part: 'Undo', children: ['Undo'] },
          { part: 'Redo', children: ['Redo'] },
        ],
      },
      { part: 'Field.Description', children: ['Sign with a finger'] },
    ],
  },
}
