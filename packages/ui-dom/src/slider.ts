import { isElement, isHTMLElement, isShadowRoot } from '@floating-ui/utils/dom'
import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { activeElement, closest, contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { AnimationFrame } from '@hamur/ui-utils/useAnimationFrame'
import { visuallyHidden } from '@hamur/ui-utils/visuallyHidden'
import { warn } from '@hamur/ui-utils/warn'
import {
  REASONS,
  SLIDER_COMPOSITE_KEYS,
  SLIDER_KEYS,
  areSliderValuesEqual,
  createFieldFocusTracker,
  createGenericEventDetails,
  formatNumber,
  formatSliderValues,
  getClosestThumbIndex,
  getDefaultSliderAriaValueText,
  getIndicatorEdge,
  getPressedThumbIndexAtMax,
  getRangeLocale,
  getSliderIndicatorEdges,
  getSliderIndicatorStyle,
  getSliderInsetPosition,
  getSliderKeyDownValue,
  getSliderRootStyle,
  getSliderThumbStyle,
  getSliderValue,
  getSliderValueAtPointer,
  getSliderValues,
  getSliderWritingMode,
  resolveThumbCollision,
  roundValueToStep,
  styleToString,
  validateMinimumDistance,
  valueToPercent,
} from '@hamur/ui-core'
import type { SliderThumbCollisionBehavior, SliderValues } from '@hamur/ui-core'
import { defineOptions, definePrimitive, fieldControl, opt } from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  AttrNames,
  ChangeAction,
  FieldState,
  PartContext,
  ResolvedOptions,
  PartTree,
} from '@hamur/ui-core/primitive/index'
import { ownLabelId, resolveOwnLabel } from './own-label'
import { matchesFocusVisible } from './popups/element'
import { isTouchLikePointerType } from './press-and-hold'

export interface SliderRef<Value> {
  current: Value
}

/** The center of an element along the slider's axis. */
export function getMidpoint(element: HTMLElement, vertical: boolean): number {
  const rect = element.getBoundingClientRect()
  return vertical ? (rect.top + rect.bottom) / 2 : (rect.left + rect.right) / 2
}

/** The nested range input of a thumb. */
export function getThumbInput(element: Element | null | undefined) {
  return element?.querySelector<HTMLInputElement>('input[type="range"]')
}

function parseSize(value: string | null | undefined) {
  const parsed = value != null ? parseFloat(value) : 0
  return Number.isNaN(parsed) ? 0 : parsed
}

function getControlOffset(styles: CSSStyleDeclaration | null, vertical: boolean) {
  if (!styles) {
    return {
      start: 0,
      end: 0,
    }
  }

  const start = !vertical ? 'InlineStart' : 'Top'
  const end = !vertical ? 'InlineEnd' : 'Bottom'

  return {
    start: parseSize(styles[`border${start}Width`]) + parseSize(styles[`padding${start}`]),
    end: parseSize(styles[`border${end}Width`]) + parseSize(styles[`padding${end}`]),
  }
}

function getFingerCoords(event: TouchEvent | PointerEvent, touchId: number | null) {
  // The event is TouchEvent
  if (touchId != null && (event as TouchEvent).changedTouches) {
    const touchEvent = event as TouchEvent
    for (let i = 0; i < touchEvent.changedTouches.length; i += 1) {
      const touch = touchEvent.changedTouches[i]
      if (touch.identifier === touchId) {
        return {
          x: touch.clientX,
          y: touch.clientY,
        }
      }
    }

    return null
  }

  // The event is PointerEvent
  return {
    x: (event as PointerEvent).clientX,
    y: (event as PointerEvent).clientY,
  }
}

interface FingerState {
  value: number | number[]
  thumbIndex: number
  didSwap: boolean
}

const INTENTIONAL_DRAG_COUNT_THRESHOLD = 2

export interface SliderControlParams {
  control: HTMLElement | null
  /** The thumb elements, by index. */
  thumbs: readonly (HTMLElement | null)[]
  disabled: boolean
  dragging: boolean
  /** Whether the thumbs are inset within the control. */
  inset: boolean
  /** Whether the slider value is an array, including single-thumb arrays. */
  isArrayValue: boolean
  vertical: boolean
  rtl: boolean
  min: number
  max: number
  step: number
  minStepsBetweenValues: number
  thumbCollisionBehavior: SliderThumbCollisionBehavior
  values: readonly number[]
  /** The px distance between the pointer and the center of a pressed thumb. */
  pressedThumbCenterOffsetRef: SliderRef<number | null>
  /** The pressed thumb, or the closest one if the control was pressed. */
  pressedThumbIndexRef: SliderRef<number>
  /** The values when the current drag started. */
  pressedValuesRef: SliderRef<readonly number[] | null>
  lastChangeReasonRef: SliderRef<string>
  setActive(index: number): void
  setDragging(dragging: boolean): void
  /** Applies a value from the pointer. Returns whether it was applied. */
  setValue(
    value: number | number[],
    reason: 'track-press' | 'drag',
    activeThumbIndex: number,
    event: TouchEvent | PointerEvent,
  ): boolean
  /** Commits the value when the interaction ends. */
  commit(value: number | readonly number[], reason: string, event: TouchEvent | PointerEvent): void
}

/** What the controller reads of a `pointerdown` on the control. */
export interface SliderPointerDownEvent {
  readonly defaultPrevented: boolean
  readonly button: number
  readonly clientX: number
  readonly clientY: number
  readonly pointerType: string
  readonly nativeEvent: PointerEvent
  preventDefault(): void
}

/**
 * The pointer and touch session of the slider's control: press, drag and release, with the
 * thumb picking, collision and the commit on release.
 */
export class SliderControlController {
  private styles: CSSStyleDeclaration | null = null
  // A number that uniquely identifies the current finger in the touch session.
  private touchId: number | null = null
  private pointerId: number | null = null

  /** The document the session's listeners are on; none before a press, as on the server. */
  private sessionDocument: Document | null = null
  // The number of touch/pointermove events that have fired.
  private moveCount = 0
  // The offset amount to each side of the control for inset sliders.
  // This value should be equal to the radius or half the width/height of the thumb.
  private insetThumbOffset = 0
  private currentInteractionValue: number | number[] | null = null
  // Whether `pointerdown` started the current gesture, so the `touchstart` that follows it
  // doesn't restart it.
  private pointerGesture = false
  private latestValues: readonly number[]
  private readonly focusFrame = AnimationFrame.create()

  constructor(private readonly getParams: () => SliderControlParams) {
    this.latestValues = getParams().values
  }

  /** Keeps the latest values in step with the rendered ones. Call after every render. */
  syncValues(values: readonly number[]) {
    this.latestValues = values
  }

  /** Reads the control's computed style once, when the control mounts. */
  captureStyles(element: HTMLElement | null) {
    if (element && this.styles == null) {
      this.styles = ownerWindow(element).getComputedStyle(element)
    }
  }

  /** Listens for touches on the control. Returns the cleanup. */
  mount(): () => void {
    const control = this.getParams().control
    if (!control) {
      return () => this.stopListening()
    }

    const unsubscribeTouchStart = addEventListener(control, 'touchstart', this.handleTouchStart, {
      passive: true,
    })

    return () => {
      unsubscribeTouchStart()
      this.focusFrame.cancel()

      this.stopListening()
    }
  }

  syncDisabled(disabled: boolean) {
    if (disabled) {
      this.focusFrame.cancel()
      this.stopListening()
      this.resetPressedThumb()
      const params = this.getParams()
      if (params.dragging) params.setDragging(false)
    }
  }

  private updatePressedThumb(nextIndex: number) {
    const params = this.getParams()
    params.pressedThumbIndexRef.current = nextIndex
    if (!params.thumbs[nextIndex]) {
      params.pressedThumbCenterOffsetRef.current = null
    }
  }

  private resetPressedThumb() {
    const params = this.getParams()
    params.pressedThumbIndexRef.current = -1
    params.pressedThumbCenterOffsetRef.current = null
  }

  private isTargetDisabledThumb(target: EventTarget | null) {
    if (!isElement(target)) {
      return false
    }

    return this.getParams().thumbs.some((thumbEl) => {
      if (!isElement(thumbEl) || !contains(thumbEl, target)) {
        return false
      }

      return getThumbInput(thumbEl)?.disabled === true
    })
  }

  private getFingerState(fingerCoords: { x: number; y: number }): FingerState | null {
    const params = this.getParams()
    const { control, values, vertical, min, max, step } = params
    const thumbIndex = params.pressedThumbIndexRef.current

    if (!control || thumbIndex < 0 || thumbIndex >= values.length) {
      if (thumbIndex >= values.length) {
        this.currentInteractionValue = null
      }
      return null
    }

    const newValue = getSliderValueAtPointer(
      {
        vertical,
        rtl: params.rtl,
        rect: control.getBoundingClientRect(),
        controlOffset: getControlOffset(this.styles, vertical),
        insetThumbOffset: this.insetThumbOffset,
        thumbCenterOffset: params.pressedThumbCenterOffsetRef.current ?? 0,
        finger: fingerCoords,
      },
      min,
      max,
      step,
    )

    if (!(values.length > 1)) {
      return {
        value: params.isArrayValue ? [newValue] : newValue,
        thumbIndex,
        didSwap: false,
      }
    }

    return resolveThumbCollision(
      params.thumbCollisionBehavior,
      values,
      this.latestValues,
      params.pressedValuesRef.current,
      thumbIndex,
      newValue,
      min,
      max,
      step,
      params.minStepsBetweenValues,
    )
  }

  private startPressing(fingerCoords: { x: number; y: number }) {
    const params = this.getParams()
    const { values, vertical, max, thumbs } = params
    const range = values.length > 1

    params.pressedValuesRef.current = range ? values.slice() : null
    this.currentInteractionValue = null
    this.latestValues = values

    const pressedThumbIndex = params.pressedThumbIndexRef.current
    let closestThumbIndex = pressedThumbIndex

    if (pressedThumbIndex > -1 && pressedThumbIndex < values.length) {
      closestThumbIndex = getPressedThumbIndexAtMax(values, pressedThumbIndex, max)
    } else {
      // pressed on control
      const axis = !vertical ? 'x' : 'y'
      closestThumbIndex = getClosestThumbIndex(
        fingerCoords[axis],
        thumbs.map((thumbEl) =>
          isElement(thumbEl) && !getThumbInput(thumbEl)?.disabled
            ? getMidpoint(thumbEl, vertical)
            : null,
        ),
      )
    }

    if (closestThumbIndex > -1 && closestThumbIndex !== pressedThumbIndex) {
      this.updatePressedThumb(closestThumbIndex)
    }

    if (params.inset) {
      const thumbEl = thumbs[closestThumbIndex]
      if (isElement(thumbEl)) {
        const thumbRect = thumbEl.getBoundingClientRect()
        const side = !vertical ? 'width' : 'height'
        this.insetThumbOffset = thumbRect[side] / 2
      }
    }
  }

  private focusThumb(thumbIndex: number) {
    const input = getThumbInput(this.getParams().thumbs[thumbIndex])
    if (!input) {
      return
    }

    input.focus({
      preventScroll: true,
      // Prevent pointer-driven focus rings in browsers that support this option.
      // Supported in Chrome from 144+.
      focusVisible: false,
    } as FocusOptions)
  }

  private setValueFromPointer(
    finger: FingerState,
    reason: 'track-press' | 'drag',
    nativeEvent: TouchEvent | PointerEvent,
  ) {
    const applied = this.getParams().setValue(finger.value, reason, finger.thumbIndex, nativeEvent)

    if (applied) {
      this.currentInteractionValue = finger.value
      this.latestValues = Array.isArray(finger.value) ? finger.value : [finger.value]

      // Only track and focus the swapped thumb once the change is actually applied so a
      // canceled swap doesn't leak the new index into subsequent moves.
      if (finger.didSwap) {
        this.updatePressedThumb(finger.thumbIndex)
        this.focusThumb(finger.thumbIndex)
      }
    }

    return applied
  }

  private handleTouchMove = (nativeEvent: TouchEvent | PointerEvent) => {
    if ('pointerId' in nativeEvent && nativeEvent.pointerId !== this.pointerId) return
    const fingerCoords = getFingerCoords(nativeEvent, this.touchId)

    if (fingerCoords == null) {
      return
    }

    this.moveCount += 1

    // Cancel move in case some other element consumed a pointerup event and it was not fired.
    if (nativeEvent.type === 'pointermove' && (nativeEvent as PointerEvent).buttons === 0) {
      this.handleTouchEnd(nativeEvent)
      return
    }

    const finger = this.getFingerState(fingerCoords)

    if (finger == null) {
      return
    }

    const params = this.getParams()
    if (validateMinimumDistance(finger.value, params.step, params.minStepsBetweenValues)) {
      if (!params.dragging && this.moveCount > INTENTIONAL_DRAG_COUNT_THRESHOLD) {
        params.setDragging(true)
      }

      this.setValueFromPointer(finger, 'drag', nativeEvent)
    }
  }

  private handleTouchEnd = (nativeEvent: TouchEvent | PointerEvent) => {
    if ('pointerId' in nativeEvent && nativeEvent.pointerId !== this.pointerId) return
    const canceledAll =
      nativeEvent.type === 'touchcancel' &&
      'changedTouches' in nativeEvent &&
      !nativeEvent.changedTouches.length &&
      !nativeEvent.touches.length
    if (!canceledAll && getFingerCoords(nativeEvent, this.touchId) == null) {
      return
    }

    const params = this.getParams()
    params.setActive(-1)
    params.setDragging(false)

    params.pressedThumbCenterOffsetRef.current = null

    // If the value array shrank or grew mid-drag, the cached interaction value no longer
    // matches the current thumbs (the pressed index can still be in range), so dropping it
    // keeps a stale or malformed array from being committed on release.
    const interactionValue = this.currentInteractionValue
    if (Array.isArray(interactionValue) && interactionValue.length !== params.values.length) {
      this.currentInteractionValue = null
    }

    if (this.currentInteractionValue != null) {
      params.commit(this.currentInteractionValue, params.lastChangeReasonRef.current, nativeEvent)
    }

    params.pressedThumbIndexRef.current = -1
    this.stopListening()
  }

  private handlePointerCancel = (nativeEvent: PointerEvent) => {
    // The browser cancels a touch pointer once it starts panning, but the touch listeners keep
    // tracking the finger until `touchend` or `touchcancel`.
    if (this.touchId != null) {
      return
    }

    this.handleTouchEnd(nativeEvent)
  }

  private handleTouchStart = (nativeEvent: TouchEvent) => {
    // Only the `touchstart` right after `pointerdown` belongs to the pointer gesture, so consume
    // the flag here where it can't outlive a cancelled gesture.
    const startedByPointer = this.pointerGesture
    this.pointerGesture = false

    const params = this.getParams()
    if (params.disabled || this.touchId != null || (this.pointerId != null && !startedByPointer)) {
      return
    }

    if (this.isTargetDisabledThumb(getTarget(nativeEvent))) {
      this.resetPressedThumb()
      return
    }

    const touch = nativeEvent.changedTouches[0]
    if (touch == null) {
      return
    }

    this.touchId = touch.identifier

    // The pointer handlers already started this gesture. Keep its state and only add the touch
    // listeners, which continue tracking the finger if the browser cancels the pointer.
    if (!startedByPointer) {
      const fingerCoords = { x: touch.clientX, y: touch.clientY }
      this.startPressing(fingerCoords)

      const finger = this.getFingerState(fingerCoords)

      if (finger == null) {
        return
      }

      this.focusThumb(finger.thumbIndex)
      this.setValueFromPointer(finger, 'track-press', nativeEvent)

      this.moveCount = 0
    }

    const doc = (this.sessionDocument = ownerDocument(params.control))
    doc.addEventListener('touchmove', this.handleTouchMove, { passive: true })
    doc.addEventListener('touchend', this.handleTouchEnd, { passive: true })
    doc.addEventListener('touchcancel', this.handleTouchEnd, { passive: true })
  }

  /** Removes the document listeners and forgets the session. */
  stopListening = () => {
    const params = this.getParams()
    const doc = this.sessionDocument
    doc?.removeEventListener('pointermove', this.handleTouchMove)
    doc?.removeEventListener('pointerup', this.handleTouchEnd)
    doc?.removeEventListener('pointercancel', this.handlePointerCancel)
    doc?.removeEventListener('touchmove', this.handleTouchMove)
    doc?.removeEventListener('touchend', this.handleTouchEnd)
    doc?.removeEventListener('touchcancel', this.handleTouchEnd)
    this.sessionDocument = null
    if (this.pointerId != null && params.control?.hasPointerCapture?.(this.pointerId)) {
      params.control.releasePointerCapture(this.pointerId)
    }
    this.pointerId = null
    this.touchId = null
    params.pressedValuesRef.current = null
    this.currentInteractionValue = null
    this.pointerGesture = false
  }

  /** Starts a press, drag or track press on a `pointerdown` in the control. */
  pointerDown(event: SliderPointerDownEvent) {
    if (this.sessionDocument && this.pointerId !== event.nativeEvent.pointerId) return
    // Replace a flag left by a cancelled gesture that had no `touchstart` to consume it.
    this.pointerGesture = false
    const params = this.getParams()
    const control = params.control
    const target = getTarget(event.nativeEvent)

    if (
      !control ||
      params.disabled ||
      event.defaultPrevented ||
      !isElement(target) ||
      // Only handle left clicks
      event.button !== 0
    ) {
      return
    }

    if (this.isTargetDisabledThumb(target)) {
      this.resetPressedThumb()
      return
    }

    const fingerCoords = { x: event.clientX, y: event.clientY }
    this.startPressing(fingerCoords)

    const finger = this.getFingerState(fingerCoords)

    if (finger == null) {
      return
    }

    const pressedOnFocusedThumb = contains(
      params.thumbs[finger.thumbIndex],
      activeElement(ownerDocument(control)),
    )

    if (pressedOnFocusedThumb) {
      event.preventDefault()
    } else {
      this.focusFrame.request(() => {
        this.focusThumb(finger.thumbIndex)
      })
    }

    params.setDragging(true)

    const pressedOnAnyThumb = params.pressedThumbCenterOffsetRef.current != null
    if (!pressedOnAnyThumb) {
      this.setValueFromPointer(finger, 'track-press', event.nativeEvent)
    }

    this.pointerId = event.nativeEvent.pointerId
    if (event.nativeEvent.pointerId) {
      control.setPointerCapture(event.nativeEvent.pointerId)
    }

    this.moveCount = 0
    // Touch and pen presses can be followed by a compatibility `touchstart` (Apple Pencil).
    this.pointerGesture = isTouchLikePointerType(event.pointerType)
    const doc = (this.sessionDocument = ownerDocument(control))
    doc.addEventListener('pointermove', this.handleTouchMove, { passive: true })
    doc.addEventListener('pointerup', this.handleTouchEnd)
    doc.addEventListener('pointercancel', this.handlePointerCancel)
  }
}

export interface SliderInsetMeasure {
  /** The thumb's center as a percentage of the control, or `undefined` when it has none. */
  position: number | undefined
}

/**
 * Measures where an inset thumb's center sits, as a percentage of the control. `null` while the
 * control cannot be measured (hidden): keep the last position until it can be.
 */
export function measureSliderInsetPosition(
  control: HTMLElement | null,
  thumb: HTMLElement | null,
  vertical: boolean,
  thumbValuePercent: number,
): SliderInsetMeasure | null {
  if (!control || !thumb) {
    return null
  }

  const thumbRect = thumb.getBoundingClientRect()
  const controlRect = control.getBoundingClientRect()

  const side = vertical ? 'height' : 'width'

  // A hidden control measures 0, so keep the last position until it can be measured again.
  if (!controlRect[side]) {
    return null
  }

  return {
    position: getSliderInsetPosition(controlRect[side], thumbRect[side], thumbValuePercent),
  }
}

/**
 * Re-measures an inset thumb when the control or the thumb resizes. The control's ref attaches
 * after a descendant's layout effect runs, so the elements are read in a microtask. Returns the
 * cleanup.
 */
export function observeSliderInset(
  getElements: () => { control: HTMLElement | null; thumb: HTMLElement | null },
  measure: (sync: boolean) => void,
): () => void {
  let resizeObserver: ResizeObserver | undefined
  let cancelled = false

  queueMicrotask(() => {
    const { control, thumb } = getElements()

    if (cancelled || !control || !thumb) {
      return
    }

    const ResizeObserverCtor = ownerWindow(control).ResizeObserver
    if (typeof ResizeObserverCtor === 'function') {
      // Observer callbacks run before paint; flush so a resize never paints a stale position.
      resizeObserver = new ResizeObserverCtor(() => measure(true))
      resizeObserver.observe(control)
      resizeObserver.observe(thumb)
    }

    // Still before the first paint, so flush to avoid a frame with the thumb hidden.
    // The observer exists first, so an unmount during this flush disconnects it.
    measure(true)
  })

  return () => {
    cancelled = true
    resizeObserver?.disconnect()
  }
}

/**
 * Restores `:focus-visible` on a thumb input after a keyboard interaction, even when a pointer
 * focused it before. Returns whether it re-focused the input.
 */
export function restoreFocusVisible(input: HTMLInputElement) {
  input.blur()
  input.focus({
    preventScroll: true,
    // Show `:focus-visible` after keyboard interaction, even if the
    // thumb was previously focused by a pointer.
    focusVisible: true,
  } as FocusOptions)
}

/** Focuses the thumb under a label press, when the label belongs to a single-thumb slider. */
export function getSingleThumbInput(control: HTMLElement | null) {
  const inputs = control?.querySelectorAll('input[type="range"]')
  return inputs?.length === 1 ? inputs[0] : null
}

/** What the renderer gives the root. */
export interface SliderRenderer {
  /** Commits the renderer's pending updates synchronously, so a resize never paints a stale thumb. */
  flushSync?: ((fn: () => void) => void) | undefined
  /** Whether the slider is in a right-to-left direction. */
  rtl?: boolean | undefined
}

/** The fields a slider's change details carry. */
export interface SliderChangeExtra {
  /** The index of the active thumb at the time of the change. */
  activeThumbIndex: number
}

export type SliderChangeReason =
  | typeof REASONS.inputChange
  | typeof REASONS.trackPress
  | typeof REASONS.drag
  | typeof REASONS.keyboard
  | typeof REASONS.none

/** What `onValueCommitted` receives besides the value. */
export interface SliderCommitDetails {
  reason: SliderChangeReason
  event: Event
}
const sliderOptions = /* @__PURE__ */ defineOptions({
  value: /* @__PURE__ */ opt.lazyAction(
    /* @__PURE__ */ opt.value<number | readonly number[]>({
      controlled: true,
      reasons: [
        REASONS.inputChange,
        REASONS.trackPress,
        REASONS.drag,
        REASONS.keyboard,
        REASONS.none,
      ],
      details: /* @__PURE__ */ opt.details<SliderChangeExtra>(),
      doc: 'The value of the slider. For range sliders, provide an array with one value per thumb.',
    }),
    'committed',
  ),
  valueCommittedAction: /* @__PURE__ */ opt.value<
    ChangeAction<number | readonly number[], SliderCommitDetails>
  >({
    action: true,
    doc: 'An async function run after `onValueCommitted` with the committed value and its details, which carry a `signal`. While its promise is pending, the parts of the slider have `data-pending`; when it rejects, the slider shows the last confirmed value again.',
  }),
  onActionError: /* @__PURE__ */ opt.value<(error: unknown, details: SliderCommitDetails) => void>({
    doc: 'Called with the reason when `valueCommittedAction` fails. Without it, the error is reported with `reportError`.',
  }),
  onValueCommitted: /* @__PURE__ */ opt.callback<
    (value: number | readonly number[], details: SliderCommitDetails) => void
  >({ doc: 'Callback function that is fired when a value change is committed.' }),
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the slider should ignore user interaction.',
  }),
  format: /* @__PURE__ */ opt.value<Intl.NumberFormatOptions>({
    doc: 'Options to format the value.',
  }),
  locale: /* @__PURE__ */ opt.value<Intl.LocalesArgument>({
    doc: 'The locale used by `Intl.NumberFormat` when formatting the value.',
  }),
  max: /* @__PURE__ */ opt.number({
    default: 100,
    doc: 'The maximum allowed value of the slider.',
  }),
  min: /* @__PURE__ */ opt.number({
    default: 0,
    doc: 'The minimum allowed value of the slider.',
  }),
  minStepsBetweenValues: /* @__PURE__ */ opt.number({
    default: 0,
    doc: 'The minimum steps between values in a range slider.',
  }),
  name: /* @__PURE__ */ opt.string({ doc: 'Identifies the field when a form is submitted.' }),
  form: /* @__PURE__ */ opt.string({ doc: 'Identifies the form that owns the slider inputs.' }),
  orientation: /* @__PURE__ */ opt.enum(['horizontal', 'vertical'], {
    default: 'horizontal',
    doc: 'The component orientation.',
  }),
  step: /* @__PURE__ */ opt.number({
    default: 1,
    doc: 'The granularity with which the slider can step through values.',
  }),
  largeStep: /* @__PURE__ */ opt.number({
    default: 10,
    doc: 'The granularity with which the slider can step through values when using Page Up/Page Down or Shift + Arrow Up/Arrow Down.',
  }),
  thumbAlignment: /* @__PURE__ */ opt.enum(['center', 'edge', 'edge-client-only'], {
    default: 'center',
    doc: 'How the thumb(s) are aligned relative to `Slider.Control` when the value is at `min` or `max`.',
  }),
  thumbCollisionBehavior: /* @__PURE__ */ opt.enum(['push', 'swap', 'none'], {
    default: 'push',
    doc: 'Controls how thumbs behave when they collide during pointer interactions.',
  }),
  id: /* @__PURE__ */ opt.id({ doc: 'The id of the root element.' }),
  renderer: /* @__PURE__ */ opt.value<SliderRenderer | undefined>(),
})

const thumbProps = /* @__PURE__ */ defineOptions({
  key: /* @__PURE__ */ opt.value<unknown>(),
  index: /* @__PURE__ */ opt.number({
    doc: 'The index of the thumb which corresponds to the index of its value in the `value` or `defaultValue` array.',
  }),
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the thumb should ignore user interaction.',
  }),
})

const inputProps = /* @__PURE__ */ defineOptions({
  ...thumbProps,
  'aria-label': /* @__PURE__ */ opt.string(),
  getAriaLabel: /* @__PURE__ */ opt.callback<(index: number) => string>(),
  'aria-valuetext': /* @__PURE__ */ opt.string({
    doc: 'A string value forwarded to the `aria-valuetext` attribute of the `input`.',
  }),
  getAriaValueText: /* @__PURE__ */ opt.callback<
    (formattedValue: string, value: number, index: number) => string
  >({
    doc: 'A function which returns a string value for the `aria-valuetext` attribute of the `input`.',
  }),
})

export type SliderOptions = ResolvedOptions<typeof sliderOptions>

const sliderState = () => ({
  active: -1,
  lastUsed: -1,
  dragging: false,
  hydrated: false,
  /** The id of the mounted `Slider.Label`, linked once it mounted. */
  labelId: undefined as string | undefined,
  /** The thumbs' keys in document order, once mounted: the index of a thumb without `index`. */
  thumbKeys: [] as readonly unknown[],
  /** Each inset thumb's measured center, by key. */
  positions: new Map<unknown, number | undefined>() as ReadonlyMap<unknown, number | undefined>,
  /** The inset indicator's measured start and end. */
  indicator: [undefined, undefined] as readonly (number | undefined)[],
  /** The input the Field registers as its control. */
  controlElement: undefined as HTMLElement | undefined,
})

export interface SliderView {
  readonly value: number | readonly number[] | undefined
  readonly pending?: boolean
  readonly actionError?: unknown
  readonly field: FieldState
  readonly active: number
  readonly lastUsed: number
  readonly dragging: boolean
  readonly hydrated: boolean
  readonly labelId: string | undefined
  readonly thumbKeys: readonly unknown[]
  readonly positions: ReadonlyMap<unknown, number | undefined>
  readonly indicator: readonly (number | undefined)[]
  readonly controlElement: HTMLElement | undefined
}

export interface ThumbSlotProps {
  key?: unknown
  index?: number | undefined
  disabled?: boolean | undefined
}

export interface InputSlotProps extends ThumbSlotProps {
  'aria-label'?: string | undefined
  getAriaLabel?: ((index: number) => string) | null | undefined
  'aria-valuetext'?: string | undefined
  getAriaValueText?:
    | ((formattedValue: string, value: number, index: number) => string)
    | null
    | undefined
}

/** The Field as a slider's thumbs use it (the scope `setField` received). */
interface SliderFieldScope {
  readonly validationMode: string
  readonly focusOwnerRef: { current: unknown }
  readonly validation: { commit(value: unknown): void; inputRef?: { current: unknown } }
  setFocused(focused: boolean): void
  setTouched(touched: boolean): void
}

const valuesCache = new WeakMap<
  readonly number[],
  { min: number; max: number; values: SliderValues }
>()

/**
 * The slider's values: clamped to `[min, max]` and sorted, the same object while the value, `min`
 * and `max` are, so the Field's registered value keeps its identity.
 */
export function getSliderViewValues(state: SliderView, options: SliderOptions): SliderValues {
  const raw = state.value ?? options.min
  if (!Array.isArray(raw)) return getSliderValues(raw as number, options.min, options.max)
  const cached = valuesCache.get(raw)
  if (cached && cached.min === options.min && cached.max === options.max) return cached.values
  const values = getSliderValues(raw, options.min, options.max)
  valuesCache.set(raw, { min: options.min, max: options.max, values })
  return values
}

const isDisabled = (state: SliderView, options: SliderOptions) =>
  options.disabled || state.field.disabled
const isThumbDisabled = (state: SliderView, options: SliderOptions, props: ThumbSlotProps) =>
  Boolean(props.disabled) || isDisabled(state, options)
const isInset = (options: SliderOptions) => options.thumbAlignment !== 'center'
const beforeHydration = (options: SliderOptions) => options.thumbAlignment === 'edge'
const flag = (on: unknown) => (on ? '' : undefined)

/** A thumb's index: its `index` prop, else its place among the mounted thumbs; `0` alone. */
export function getSliderThumbIndex(
  state: SliderView,
  options: SliderOptions,
  props: ThumbSlotProps,
) {
  if (getSliderViewValues(state, options).values.length <= 1) return 0
  return props.index ?? state.thumbKeys.indexOf(props.key)
}

const inputIdOf = (state: SliderView, options: SliderOptions, key: unknown) =>
  getSliderViewValues(state, options).values.length > 1
    ? `${state.field.id}-input-${String(key ?? 0)}`
    : (state.field.controlId ?? undefined)

const ariaLabelOf = (props: InputSlotProps, index: number) =>
  typeof props.getAriaLabel === 'function' ? props.getAriaLabel(index) : props['aria-label']

/**
 * The root's resolved `aria-labelledby`: the Field's label (or the root's own `aria-labelledby`,
 * which the Field link registers) before the `Slider.Label`. A thumb's input names it while the
 * thumb has no `aria-label`, on the server too; the root, which renders before its Label, once the
 * Label mounted.
 */
function labelledBy(
  when?: (props: InputSlotProps, state: SliderView, options: SliderOptions) => boolean,
) {
  return {
    '~names': ['aria-labelledby'],
    compute: () => ({}),
    '~eval': (
      out: Record<string, string | undefined>,
      name: string,
      _entry: object,
      owner: {
        ids?: { resolve(target: string, key: unknown, tracker: unknown): string | undefined }
      },
      state: SliderView,
      options: SliderOptions,
      props: InputSlotProps,
      tracker: unknown,
    ) => {
      out[name] =
        when && !when(props, state, options)
          ? undefined
          : (owner.ids?.resolve('fieldLabel', undefined, tracker) ??
            (when ? resolveOwnLabel(owner, state, options) : state.labelId))
    },
  } as unknown as AttrNames<SliderView, SliderOptions, InputSlotProps>
}

const shared = {
  'data-disabled': (state: SliderView, options: SliderOptions) => flag(isDisabled(state, options)),
  'data-dragging': (state: SliderView) => flag(state.dragging),
  'data-orientation': (_: SliderView, options: SliderOptions) => options.orientation,
  'data-pending': (state: SliderView) => flag(state.pending === true),
}

/** The state every part's `render`, `className` and `style` receive. */
const partState = (state: SliderView, options: SliderOptions) => ({
  activeThumbIndex: state.active,
  disabled: isDisabled(state, options),
  dragging: state.dragging,
  orientation: options.orientation,
  max: options.max,
  min: options.min,
  minStepsBetweenValues: options.minStepsBetweenValues,
  step: options.step,
  values: getSliderViewValues(state, options).values,
  pending: state.pending === true,
  actionError: state.actionError,
})

function getThumbStyle(state: SliderView, options: SliderOptions, props: ThumbSlotProps) {
  const { values } = getSliderViewValues(state, options)
  const index = getSliderThumbIndex(state, options, props)
  const style = getSliderThumbStyle({
    vertical: options.orientation === 'vertical',
    rtl: Boolean(options.renderer?.rtl),
    inset: isInset(options),
    thumbValuePercent: valueToPercent(values[index], options.min, options.max),
    positionPercent: state.positions.get(props.key),
    range: values.length > 1,
    activeIndex: state.active,
    index,
    safeLastUsedThumbIndex:
      state.lastUsed >= 0 && state.lastUsed < values.length ? state.lastUsed : -1,
    hideUntilHydrated: beforeHydration(options) && !state.hydrated,
  })
  return styleToString(style ?? (visuallyHidden as Record<string, unknown>))
}

const inputStyles: Record<string, string> = {}
function getInputStyle(options: SliderOptions) {
  const writingMode = getSliderWritingMode(
    options.orientation === 'vertical',
    Boolean(options.renderer?.rtl),
  )
  // So that VoiceOver's focus indicator matches the thumb's dimensions.
  return (inputStyles[String(writingMode)] ??= styleToString({
    ...visuallyHidden,
    width: '100%',
    height: '100%',
    writingMode,
  }))
}

function getIndicatorStyle(state: SliderView, options: SliderOptions) {
  const { values } = getSliderViewValues(state, options)
  const inset = isInset(options)
  const edges = inset ? undefined : getSliderIndicatorEdges(values, options.min, options.max)
  return styleToString(
    getSliderIndicatorStyle({
      vertical: options.orientation === 'vertical',
      range: values.length > 1,
      inset,
      start: edges ? edges.start : state.indicator[0],
      end: edges ? edges.end : state.indicator[1],
      forceHidden: inset && beforeHydration(options) && !state.hydrated,
    }),
  )
}

function thumbBound(
  state: SliderView,
  options: SliderOptions,
  props: InputSlotProps,
  direction: -1 | 1,
) {
  const edge = direction < 0 ? options.min : options.max
  if (options.thumbCollisionBehavior !== 'none') return String(edge)
  const { values } = getSliderViewValues(state, options)
  const index = getSliderThumbIndex(state, options, props)
  const neighbor = values[index + direction]
  if (index < 0 || neighbor === undefined) return String(edge)
  const { min, step, minStepsBetweenValues } = options
  const bound = neighbor - direction * step * minStepsBetweenValues
  const snapped = roundValueToStep(bound, step, min)
  // The input would move a value that lies outside its own bounds.
  return String(
    direction < 0
      ? Math.max(min, Math.min(snapped, values[index]))
      : Math.min(options.max, Math.max(snapped, values[index])),
  )
}

function getAriaValueText(state: SliderView, options: SliderOptions, props: InputSlotProps) {
  const { values } = getSliderViewValues(state, options)
  const index = getSliderThumbIndex(state, options, props)
  const locale = getRangeLocale(options.locale, state.hydrated)
  if (typeof props.getAriaValueText === 'function') {
    const value = values[index]
    return props.getAriaValueText(formatNumber(value, locale, options.format), value, index)
  }
  return (
    props['aria-valuetext'] ?? getDefaultSliderAriaValueText(values, index, options.format, locale)
  )
}

/** The default text of `Slider.Value`: the formatted values, joined by an en dash. */
export function getSliderValueText(
  values: readonly number[],
  locale: Intl.LocalesArgument | undefined,
  format: Intl.NumberFormatOptions | undefined,
) {
  const formatted = formatSliderValues(values, locale, format)
  return { formatted, text: formatted.join(' – ') }
}

function getControlById(label: Element, id: string) {
  let root = label.getRootNode()
  while (isShadowRoot(root)) {
    const element = root.getElementById(id)
    if (element) return element
    root = root.host.getRootNode()
  }
  return ownerDocument(label).getElementById(id)
}

// Available from Chrome 144+ (January 2026). Safari and Firefox already support it.
const focusWithVisible = (element: HTMLElement) =>
  element.focus({ focusVisible: true } as FocusOptions)

export interface SliderApi {
  setValue(
    value: number | number[],
    reason: SliderChangeReason,
    event: Event,
    index: number,
  ): boolean
  commit(value: number | readonly number[], reason: string, event: Event): void
  attachRoot(element: Element, part: PartContext): () => void
  attachControl(element: Element, part: PartContext): () => void
  attachThumb(element: Element, part: PartContext): () => void
  attachInput(element: Element, part: PartContext): () => void
  attachLabel(element: Element, part: PartContext): () => void
  controlPointerDown(event: PointerEvent): void
  thumbPointerDown(event: PointerEvent, part: PartContext): void
  inputChange(event: Event, part: PartContext): void
  inputFocus(event: FocusEvent, part: PartContext): void
  inputBlur(event: FocusEvent, part: PartContext): void
  inputKeyDown(event: KeyboardEvent, part: PartContext): void
  labelClick(event: MouseEvent, part: PartContext): void
  /** Whether a thumb's input is being blurred and focused again to show `:focus-visible`. */
  isRestoringFocus(key: unknown): boolean
}

interface InputRecord {
  readonly el: HTMLInputElement
  restoring: boolean
  disabled: boolean | undefined
  track: ((focused: boolean) => void) | undefined
}

interface SliderRuntime {
  readonly api: SliderApi
  destroy(): void
}

function createSliderRuntime(context: {
  instance: AnyInstance
  state: object
  options: object
  set(key: string, value: unknown): void
  change(key: 'value', value: unknown, init: object): boolean
  commit(key: 'value', value: unknown, details: object): boolean
}): SliderRuntime {
  const { instance } = context
  const state = context.state as SliderView
  const options = context.options as SliderOptions
  const set = (key: string, value: unknown) => context.set(key, value)
  let control: HTMLElement | null = null
  const thumbs: { key: unknown; el: HTMLElement }[] = []
  const inputs = new Map<unknown, InputRecord>()
  const pressedThumbCenterOffsetRef: SliderRef<number | null> = { current: null }
  const pressedThumbIndexRef: SliderRef<number> = { current: -1 }
  const pressedValuesRef: SliderRef<readonly number[] | null> = { current: null }
  const lastChangeReasonRef: SliderRef<string> = { current: REASONS.none }
  const scope = () =>
    (instance.api as unknown as { fieldScope(): SliderFieldScope | undefined }).fieldScope()
  const values = () => getSliderViewValues(state, options)
  const vertical = () => options.orientation === 'vertical'
  const thumbIndexOf = (props: unknown) =>
    getSliderThumbIndex(state, options, props as ThumbSlotProps)

  const setActive = (index: number) =>
    instance.batch(() => {
      set('active', index)
      if (index !== -1) set('lastUsed', index)
    })

  // Redefines the event's target so form libraries can read the name and the value.
  const setValue = (
    value: number | number[],
    reason: SliderChangeReason,
    event: Event,
    activeThumbIndex: number,
  ) => {
    if (Number.isNaN(value) || areSliderValuesEqual(value, state.value ?? options.min)) {
      return false
    }
    const Constructor = event.constructor as typeof Event
    const cloned = new Constructor(event.type, event)
    Object.defineProperty(cloned, 'target', {
      writable: true,
      value: { value, name: state.field.name ?? options.name },
    })
    const applied = context.change('value', value, {
      reason,
      event: cloned,
      details: { activeThumbIndex },
    })
    if (applied) lastChangeReasonRef.current = reason
    return applied
  }

  const commit = (value: number | readonly number[], reason: string, event: Event) => {
    const details = createGenericEventDetails(reason, event) as unknown as SliderCommitDetails
    options.onValueCommitted?.(value, details)
    context.change('value', value, {
      reason: reason as never,
      event,
      shared: details as never,
      commit: true,
    })
  }

  const changeInput = (
    valueInput: number,
    index: number,
    event: Event,
    reason: SliderChangeReason,
  ) => {
    const { range, values: current } = values()
    const next = getSliderValue(valueInput, index, options.min, options.max, range, current)
    if (validateMinimumDistance(next, options.step, options.minStepsBetweenValues)) {
      const applied = setValue(next, reason, event, index)
      scope()?.setTouched(true)
      if (applied) commit(next, reason, event)
    }
  }

  const controller = new SliderControlController(() => ({
    control,
    thumbs: thumbs.map((thumb) => thumb.el),
    disabled: isDisabled(state, options),
    dragging: state.dragging,
    inset: isInset(options),
    isArrayValue: values().range,
    vertical: vertical(),
    rtl: Boolean(options.renderer?.rtl),
    min: options.min,
    max: options.max,
    step: options.step,
    minStepsBetweenValues: options.minStepsBetweenValues,
    thumbCollisionBehavior: options.thumbCollisionBehavior,
    values: values().values,
    pressedThumbCenterOffsetRef,
    pressedThumbIndexRef,
    pressedValuesRef,
    lastChangeReasonRef,
    setActive,
    setDragging: (dragging) => set('dragging', dragging),
    setValue: (value, reason, activeThumbIndex, event) =>
      setValue(value, reason, event, activeThumbIndex),
    commit,
  }))
  const stopValues = instance.watch((tracker) => {
    const view = instance.view(tracker)
    controller.syncValues(
      getSliderViewValues(view.state as SliderView, view.options as SliderOptions).values,
    )
  })

  const sortThumbs = () => {
    thumbs.sort((a, b) =>
      a.el === b.el
        ? 0
        : a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING
          ? -1
          : 1,
    )
    const keys = thumbs.map((thumb) => thumb.key)
    const last = state.thumbKeys
    if (keys.length !== last.length || keys.some((key, index) => key !== last[index])) {
      set('thumbKeys', keys)
    }
  }

  const recordOf = (part: PartContext) => inputs.get((part.props as ThumbSlotProps).key)

  // The Field's focused state belongs to the thumb whose input last took focus.
  const track = (record: InputRecord, part: PartContext, focused: boolean) => {
    const field = scope()
    if (!field) return
    record.track ??= createFieldFocusTracker(
      () => isThumbDisabled(state, options, part.props as ThumbSlotProps),
      field.focusOwnerRef as never,
      (next) => scope()?.setFocused(next),
    )
    record.track(focused)
  }

  const api: SliderApi = {
    setValue,
    commit,
    attachRoot(el, part) {
      const rootCommit = () => {
        if (process.env.NODE_ENV !== 'production' && options.min >= options.max) {
          warn('Slider `max` must be greater than `min`.')
        }
        if (!isDisabled(state, options)) return
        // Firefox and Safari keep the focus on a disabled element.
        const focused = activeElement(ownerDocument(el))
        if (contains(el, focused)) (focused as HTMLElement).blur()
        if (state.active !== -1) setActive(-1)
      }
      const stop = part.watchProps?.(rootCommit)
      rootCommit()
      return () => stop?.()
    },
    attachControl(el) {
      control = el as HTMLElement
      controller.captureStyles(control)
      const unmount = controller.mount()
      const stop = instance.watch((tracker) => {
        const view = instance.view(tracker)
        controller.syncDisabled(isDisabled(view.state as SliderView, view.options as SliderOptions))
      })
      return () => {
        stop()
        unmount()
        if (control === el) control = null
      }
    },
    attachThumb(el, part) {
      const thumb = { key: (part.props as ThumbSlotProps).key, el: el as HTMLElement }
      thumbs.push(thumb)
      sortThumbs()
      let applied: [number | undefined, number] = [undefined, -1]
      let measured: string | undefined
      let stopObserver: (() => void) | undefined
      const geometry = () => {
        const index = thumbIndexOf(part.props)
        const current = values().values
        return {
          index,
          last: index === current.length - 1,
          percent: valueToPercent(current[index], options.min, options.max),
        }
      }
      const measure = (sync?: boolean) => {
        const { index, last, percent } = geometry()
        const result = measureSliderInsetPosition(control, thumb.el, vertical(), percent)
        if (!result) return
        const edge = getIndicatorEdge(index, last)
        if (result.position === applied[0] && edge === applied[1]) return
        applied = [result.position, edge]
        const update = () =>
          instance.batch(() => {
            set('positions', new Map(state.positions).set(thumb.key, result.position))
            if (edge === 0) set('indicator', [result.position, state.indicator[1]])
            else if (edge === 1) set('indicator', [state.indicator[0], result.position])
          })
        const flushSync = options.renderer?.flushSync
        if (sync && flushSync) flushSync(update)
        else update()
      }
      const thumbCommit = () => {
        const inset = isInset(options)
        const { index, last, percent } = geometry()
        const next = `${inset} ${percent} ${index} ${last}`
        if (next !== measured) {
          measured = next
          if (inset) measure()
        }
        if (inset && !stopObserver) {
          stopObserver = observeSliderInset(() => ({ control, thumb: thumb.el }), measure)
        } else if (!inset && stopObserver) {
          stopObserver()
          stopObserver = undefined
        }
      }
      const stop = part.watchProps?.(thumbCommit)
      thumbCommit()
      return () => {
        stop?.()
        stopObserver?.()
        const at = thumbs.indexOf(thumb)
        if (at !== -1) thumbs.splice(at, 1)
        if (!instance.destroyed) sortThumbs()
      }
    },
    attachInput(el, part) {
      const key = (part.props as ThumbSlotProps).key
      const record: InputRecord = {
        el: el as HTMLInputElement,
        restoring: false,
        disabled: undefined,
        track: undefined,
      }
      inputs.set(key, record)
      set('controlElement', el as HTMLElement)
      const validationRef = scope()?.validation.inputRef
      if (validationRef) validationRef.current = el
      // As the Field's focus hook: a thumb disabled while focused releases the focused state.
      const sync = () => {
        const disabled = isThumbDisabled(state, options, part.props as ThumbSlotProps)
        if (disabled === record.disabled) return
        if (record.disabled !== undefined) track(record, part, false)
        record.disabled = disabled
        if ((el.getRootNode() as Document | ShadowRoot).activeElement === el) {
          track(record, part, true)
        }
      }
      const stop = part.watchProps?.(sync)
      sync()
      return () => {
        stop?.()
        track(record, part, false)
        if (inputs.get(key) === record) inputs.delete(key)
        if (state.controlElement === el) {
          const other = inputs.values().next().value as InputRecord | undefined
          set('controlElement', other?.el)
        }
        if (validationRef?.current === el) validationRef.current = null
      }
    },
    attachLabel(el, part) {
      const link = () => {
        const id = el.id || undefined
        if (state.labelId !== id) set('labelId', id)
      }
      const stop = part.watchProps?.(link)
      link()
      return () => {
        stop?.()
        if (!instance.destroyed && state.labelId === (el.id || undefined)) {
          set('labelId', undefined)
        }
      }
    },
    controlPointerDown(event) {
      controller.pointerDown({
        defaultPrevented: event.defaultPrevented,
        button: event.button,
        clientX: event.clientX,
        clientY: event.clientY,
        pointerType: event.pointerType,
        nativeEvent: event,
        preventDefault: () => event.preventDefault(),
      })
    },
    thumbPointerDown(event, part) {
      // Keep disabled thumbs from writing transient pointer state.
      if (isThumbDisabled(state, options, part.props as ThumbSlotProps)) return
      pressedThumbIndexRef.current = thumbIndexOf(part.props)
      const midpoint = getMidpoint(part.el as HTMLElement, vertical())
      pressedThumbCenterOffsetRef.current = (vertical() ? event.clientY : event.clientX) - midpoint
    },
    inputChange(event, part) {
      changeInput(
        (part.el as HTMLInputElement).valueAsNumber,
        thumbIndexOf(part.props),
        event,
        REASONS.inputChange,
      )
    },
    inputFocus(event, part) {
      const record = recordOf(part)
      if (!record) return
      const restoring = record.restoring
      record.restoring = false
      setActive(thumbIndexOf(part.props))
      track(record, part, true)
      if (restoring) event.stopPropagation()
    },
    inputBlur(event, part) {
      const record = recordOf(part)
      if (!record) return
      if (record.restoring) {
        event.stopPropagation()
        return
      }
      setActive(-1)
      // Moving to another thumb of the same slider is not a blur of the field.
      const next = event.relatedTarget as Element | null
      if (thumbs.some((thumb) => contains(thumb.el, next))) return
      const field = scope()
      field?.setTouched(true)
      track(record, part, false)
      if (field?.validationMode === 'onBlur') {
        const { range, values: current } = values()
        const index = thumbIndexOf(part.props)
        field.validation.commit(
          getSliderValue(current[index], index, options.min, options.max, range, current),
        )
      }
    },
    inputKeyDown(event, part) {
      if (event.defaultPrevented || !SLIDER_KEYS.has(event.key)) return
      if (SLIDER_COMPOSITE_KEYS.has(event.key)) event.stopPropagation()
      const index = thumbIndexOf(part.props)
      const current = values().values
      const next = getSliderKeyDownValue({
        key: event.key,
        shiftKey: event.shiftKey,
        rtl: Boolean(options.renderer?.rtl),
        thumbValue: current[index],
        index,
        values: current,
        min: options.min,
        max: options.max,
        step: options.step,
        largeStep: options.largeStep,
        minStepsBetweenValues: options.minStepsBetweenValues,
      })
      if (next === null) return
      const el = part.el as HTMLInputElement
      const record = recordOf(part)
      const restore = record && !matchesFocusVisible(el)
      const rootNode = el.getRootNode() as Document | ShadowRoot
      const change = () => {
        changeInput(next, index, event, REASONS.keyboard)
        instance.settle()
      }
      const flushSync = options.renderer?.flushSync
      if (flushSync) flushSync(change)
      else change()
      event.preventDefault()
      if (!restore) return
      // After Vue's render, a microtask, or a screen reader may read the old value on focus.
      queueMicrotask(() => {
        if (!el.isConnected || el.disabled || rootNode.activeElement !== el) return
        record.restoring = true
        restoreFocusVisible(el)
      })
    },
    labelClick(event, part) {
      if (closest(getTarget(event) as Element | null, 'button,input,select,textarea')) return
      // Prevent text selection when double clicking the label.
      if (!event.defaultPrevented && event.detail > 1) event.preventDefault()
      const controlId = state.field.controlId
      if (controlId) {
        const element = getControlById(part.el, controlId)
        if (isHTMLElement(element)) {
          focusWithVisible(element)
          return
        }
      }
      const fallback = getSingleThumbInput(control)
      if (isHTMLElement(fallback)) focusWithVisible(fallback)
    },
    isRestoringFocus: (key) => Boolean(inputs.get(key)?.restoring),
  }
  return {
    api,
    destroy() {
      stopValues()
      controller.stopListening()
    },
  }
}

// An instance destroyed and kept again in the same task (React's StrictMode) keeps its runtime.
const runtimes = new WeakMap<AnyInstance, SliderRuntime>()
function release(instance: AnyInstance, runtime: SliderRuntime) {
  queueMicrotask(() => {
    if (runtimes.get(instance) !== runtime) return
    if (instance.destroyed) {
      runtimes.delete(instance)
      runtime.destroy()
    } else {
      instance.own(() => release(instance, runtime))
    }
  })
}

/**
 * Slider as a primitive (01 · The primitive): a `role="group"` root, a label, an `<output>` of the
 * values, the control a pointer presses and drags, the track, an indicator, and a thumb per value
 * with its `<input type="range">` (the `input` slot, keyed like the thumb). The Field comes from
 * the `fieldControl` behavior; the thumbs' inputs own its focus and touch.
 */
export const sliderPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'slider',
  options: sliderOptions,
  uses: [
    /* @__PURE__ */ fieldControl({
      input: 'input',
      parts: ['label', 'value', 'control', 'track', 'thumb', 'indicator'],
      value: (state: SliderView, options: SliderOptions) =>
        getSliderViewValues(state, options).fieldValue,
      labelable: () => 'input',
      ariaLabelWins: false,
      idOnRoot: true,
      focusParts: true,
      filled: false,
    }),
  ],
  state: sliderState,
  client: () => ({ hydrated: true }),
  api: (context): SliderApi => {
    const { instance } = context
    let runtime = runtimes.get(instance)
    if (!runtime) runtimes.set(instance, (runtime = createSliderRuntime(context as never)))
    const kept = runtime
    context.own(() => release(instance, kept))
    return runtime.api
  },
  slots: (slot) => ({
    root: slot({
      attrs: {
        role: 'group',
        id: (state, options) => options.id ?? state.field.id,
        'aria-labelledby': labelledBy(),
        style: (state, options) =>
          styleToString(
            getSliderRootStyle(
              getSliderViewValues(state, options).values,
              options.min,
              options.max,
            ),
          ),
        ...shared,
      },
      bind: (el, part) => part.api.attachRoot(el, part),
      state: partState,
    }),
    label: slot({
      attrs: {
        id: ownLabelId,
        ...shared,
      },
      on: {
        click: (event, part) => part.api.labelClick(event, part),
        pointerdown: (event) => event.preventDefault(),
      },
      bind: (el, part) => part.api.attachLabel(el, part),
      state: partState,
    }),
    value: slot({
      attrs: {
        // Off by default: it would announce every value while dragging. Reads the format and the
        // locale so a renderer that formats the text renders the part again when they change.
        'aria-live': (_, options) => (void options.format, void options.locale, 'off'),
        for: (state, options) =>
          state.thumbKeys
            .map((key) => inputIdOf(state, options, key))
            .join(' ')
            .trim() || undefined,
        ...shared,
      },
      state: partState,
    }),
    control: slot({
      attrs: {
        'data-base-ui-slider-control': (_, options) => flag(beforeHydration(options)),
        ...shared,
      },
      on: { pointerdown: (event, part) => part.api.controlPointerDown(event) },
      bind: (el, part) => part.api.attachControl(el, part),
      state: partState,
    }),
    track: slot({ attrs: { style: 'position: relative;', ...shared }, state: partState }),
    indicator: slot({
      attrs: {
        'data-base-ui-slider-indicator': (_, options) => flag(beforeHydration(options)),
        style: getIndicatorStyle,
        ...shared,
      },
      state: partState,
    }),
    thumb: slot({
      props: thumbProps,
      attrs: {
        'data-index': (state, options, props) => String(getSliderThumbIndex(state, options, props)),
        id: (state, _, props) => `${state.field.id}-thumb-${String(props.key ?? 0)}`,
        style: getThumbStyle,
        ...shared,
        'data-disabled': (state, options, props) => flag(isThumbDisabled(state, options, props)),
      },
      on: { pointerdown: (event, part) => part.api.thumbPointerDown(event, part) },
      bind: (el, part) => part.api.attachThumb(el, part),
      state: (state, options, props) => ({
        ...partState(state, options),
        disabled: isThumbDisabled(state, options, props),
      }),
    }),
    input: slot({
      props: inputProps,
      attrs: {
        'aria-label': (state, options, props) =>
          ariaLabelOf(props, getSliderThumbIndex(state, options, props)),
        'aria-labelledby': labelledBy(
          (props, state, options) =>
            ariaLabelOf(props, getSliderThumbIndex(state, options, props)) == null,
        ),
        'aria-orientation': (_, options) => options.orientation,
        'aria-valuenow': (state, options, props) => {
          const value = getSliderViewValues(state, options).values[
            getSliderThumbIndex(state, options, props)
          ]
          return value === undefined ? undefined : String(value)
        },
        'aria-valuetext': getAriaValueText,
        disabled: (state, options, props) => flag(isThumbDisabled(state, options, props)),
        form: (_, options) => options.form,
        id: (state, options, props) => inputIdOf(state, options, props.key),
        max: (state, options, props) => thumbBound(state, options, props, 1),
        min: (state, options, props) => thumbBound(state, options, props, -1),
        name: (state, options) => state.field.name ?? options.name,
        step: (_, options) => String(options.step),
        type: 'range',
        value: (state, options, props) => {
          const value = getSliderViewValues(state, options).values[
            getSliderThumbIndex(state, options, props)
          ]
          return value === undefined ? '' : String(value)
        },
        style: (_, options) => getInputStyle(options),
        'aria-invalid': (state, options, props) =>
          state.field.valid === false && !isThumbDisabled(state, options, props)
            ? 'true'
            : undefined,
      },
      on: {
        change: (event, part) => part.api.inputChange(event, part),
        focus: (event, part) => part.api.inputFocus(event, part),
        blur: (event, part) => part.api.inputBlur(event, part),
        keydown: (event, part) => part.api.inputKeyDown(event, part),
      },
      bind: (el, part) => part.api.attachInput(el, part),
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const sliderTags = {
  root: 'div',
  label: 'div',
  value: 'output',
  control: 'div',
  track: 'div',
  thumb: 'div',
  input: 'input',
  indicator: 'div',
} as const

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const sliderDocs = {
  component: 'Slider',
  source: 'packages/ui-dom/src/slider.ts',
  parts: {
    Control: {
      slot: 'control',
      export: 'SliderControl',
      description: 'The clickable, interactive part of the slider.\nRenders a `<div>` element.',
      attributes: {
        'data-dragging': 'Present while the user is dragging.',
        'data-orientation': 'Indicates the orientation of the slider.',
        'data-pending': 'Present while a `valueCommittedAction` run is pending or waiting.',
        'data-disabled': 'Present when the slider is disabled.',
        'data-valid': 'Present when the slider is in a valid state (when wrapped in Field.Root).',
        'data-invalid':
          'Present when the slider is in an invalid state (when wrapped in Field.Root).',
        'data-touched': 'Present when the slider has been touched (when wrapped in Field.Root).',
        'data-dirty': "Present when the slider's value has changed (when wrapped in Field.Root).",
        'data-focused': 'Present when the slider is focused (when wrapped in Field.Root).',
      },
      internal: ['data-filled', 'data-base-ui-slider-control'],
    },
    Indicator: {
      slot: 'indicator',
      export: 'SliderIndicator',
      description: 'Visualizes the current value of the slider.\nRenders a `<div>` element.',
      attributes: {
        'data-dragging': 'Present while the user is dragging.',
        'data-orientation': 'Indicates the orientation of the slider.',
        'data-pending': 'Present while a `valueCommittedAction` run is pending or waiting.',
        'data-disabled': 'Present when the slider is disabled.',
        'data-valid': 'Present when the slider is in a valid state (when wrapped in Field.Root).',
        'data-invalid':
          'Present when the slider is in an invalid state (when wrapped in Field.Root).',
        'data-touched': 'Present when the slider has been touched (when wrapped in Field.Root).',
        'data-dirty': "Present when the slider's value has changed (when wrapped in Field.Root).",
        'data-focused': 'Present when the slider is focused (when wrapped in Field.Root).',
      },
      internal: ['data-filled', 'data-base-ui-slider-indicator'],
    },
    Label: {
      slot: 'label',
      export: 'SliderLabel',
      description:
        'An accessible label that is automatically associated with the slider thumbs.\nRenders a `<div>` element.',
      attributes: {},
      internal: [
        'data-touched',
        'data-dirty',
        'data-filled',
        'data-focused',
        'data-valid',
        'data-invalid',
        'data-disabled',
        'data-dragging',
        'data-orientation',
        'data-pending',
      ],
      props: {
        className: {
          type: 'string | ((state: SliderRootState) => string | undefined)',
        },
        style: {
          type: 'React.CSSProperties | ((state: SliderRootState) => React.CSSProperties | undefined)',
        },
        render: {
          type: 'React.ReactElement<unknown, string | React.JSXElementConstructor<any>> | ComponentRenderFn<HTMLProps, SliderRootState>',
        },
      },
    },
    Root: {
      slot: 'root',
      export: 'SliderRoot',
      description: 'Groups all parts of the slider.\nRenders a `<div>` element.',
      options: true,
      attributes: {
        'data-dragging': 'Present while the user is dragging.',
        'data-orientation': 'Indicates the orientation of the slider.',
        'data-pending': 'Present while a `valueCommittedAction` run is pending or waiting.',
        'data-disabled': 'Present when the slider is disabled.',
        'data-valid': 'Present when the slider is in a valid state (when wrapped in Field.Root).',
        'data-invalid':
          'Present when the slider is in an invalid state (when wrapped in Field.Root).',
        'data-touched': 'Present when the slider has been touched (when wrapped in Field.Root).',
        'data-dirty': "Present when the slider's value has changed (when wrapped in Field.Root).",
        'data-focused': 'Present when the slider is focused (when wrapped in Field.Root).',
      },
      internal: ['data-filled'],
      accepted: ['id', 'aria-labelledby'],
      cssVariables: {
        '--slider-range-start': {
          description:
            'The first value as a percentage of `min` to `max`, inherited by every part. `0%` with one value.',
          type: 'percentage',
        },
        '--slider-range-end': {
          description:
            'The last value as a percentage of `min` to `max`, measured from `min` and inherited by every part.',
          type: 'percentage',
        },
      },
      props: {
        defaultValue: {
          type: 'Value',
          description:
            "The uncontrolled value of the slider when it's initially rendered.\n\nTo render a controlled slider, use the `value` prop instead.",
        },
        value: {
          type: 'Value',
          description:
            'The value of the slider.\nFor range sliders, provide an array with one value per thumb.',
        },
        onValueChange: {
          type: '((value: Value extends number ? number : Value, eventDetails: SliderRootChangeEventDetails) => void)',
          description:
            "Callback function that is fired when the slider's value changed.\nReceives the new value as the first argument; the originating event is\navailable as `eventDetails.event`. The value is also reflected on\n`eventDetails.event.target.value` for form integration.\n\nThe `eventDetails.reason` indicates what triggered the change:\n\n- `'input-change'` when the hidden range input emits a change event (for example, via form integration)\n- `'track-press'` when the control track is pressed\n- `'drag'` while dragging a thumb\n- `'keyboard'` for keyboard input\n- `'none'` when the change is triggered without a specific interaction",
        },
        onValueCommitted: {
          type: '((value: Value extends number ? number : Value, eventDetails: SliderRootCommitEventDetails) => void)',
          description:
            "Callback function that is fired when a value change is committed.\nDoes not fire if the value did not change, or if the change was canceled.\n**Warning**: This is a generic event, not a change event.\n\nThe `eventDetails.reason` indicates what triggered the commit:\n\n- `'drag'` while dragging a thumb\n- `'track-press'` when the control track is pressed\n- `'keyboard'` for keyboard input\n- `'input-change'` when the hidden range input emits a change event (for example, via form integration)\n- `'none'` when the commit occurs without a specific interaction",
        },
        form: {
          description:
            'Identifies the form that owns the slider inputs.\nUseful when the slider is rendered outside the form.',
        },
        locale: {
          type: 'Intl.LocalesArgument',
          description:
            "The locale used by `Intl.NumberFormat` when formatting the value.\nDefaults to the user's runtime locale.\nWhen server rendering, `en-US` is used until hydration.",
        },
        thumbAlignment: {
          description:
            'How the thumb(s) are aligned relative to `Slider.Control` when the value is at `min` or `max`:\n- `center`: The center of the thumb is aligned with the control edge\n- `edge`: The thumb is inset within the control such that its edge is aligned with the control edge\n- `edge-client-only`: Same as `edge` but renders after React hydration on the client, reducing bundle size in return',
        },
        thumbCollisionBehavior: {
          type: '"none" | "push" | "swap"',
          description:
            "Controls how thumbs behave when they collide during pointer interactions.\n\n- `'push'` (default): Thumbs push each other without restoring their previous positions when dragged back.\n- `'swap'`: Thumbs swap places when dragged past each other.\n- `'none'`: Thumbs cannot move past each other; excess movement is ignored.",
        },
        step: {
          description:
            'The granularity with which the slider can step through values. (A "discrete" slider.)\nThe `min` prop serves as the origin for the valid values.\nWe recommend (max - min) to be evenly divisible by the step.',
        },
        min: {
          description: 'The minimum allowed value of the slider.\nShould not be equal to max.',
        },
        max: {
          description: 'The maximum allowed value of the slider.\nShould not be equal to min.',
        },
        format: {
          type: 'Intl.NumberFormatOptions',
        },
        orientation: {
          type: 'Orientation',
        },
      },
      omit: ['id'],
    },
    Thumb: {
      slot: 'thumb',
      export: 'SliderThumb',
      description:
        'The draggable part of the slider at the tip of the indicator.\nRenders a `<div>` element and a nested `<input type="range">`.',
      attributes: {
        'data-index': 'Indicates the index of the thumb in range sliders.',
        'data-dragging': 'Present while the user is dragging.',
        'data-orientation': 'Indicates the orientation of the slider.',
        'data-pending': 'Present while a `valueCommittedAction` run is pending or waiting.',
        'data-disabled': 'Present when the thumb or the slider is disabled.',
        'data-valid': 'Present when the slider is in a valid state (when wrapped in Field.Root).',
        'data-invalid':
          'Present when the slider is in an invalid state (when wrapped in Field.Root).',
        'data-touched': 'Present when the slider has been touched (when wrapped in Field.Root).',
        'data-dirty': "Present when the slider's value has changed (when wrapped in Field.Root).",
        'data-focused': 'Present when the slider is focused (when wrapped in Field.Root).',
      },
      internal: ['data-filled'],
      accepted: ['id', 'aria-describedby', 'aria-label', 'aria-labelledby', 'tabIndex'],
      props: {
        'aria-valuetext': {
          type: 'string',
          default: null,
          required: false,
          description:
            'A string value forwarded to the [`aria-valuetext`](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-valuetext) attribute of the `input`.\nIgnored when `getAriaValueText` is provided.',
        },
        getAriaLabel: {
          type: '((index: number) => string) | null',
          default: null,
          required: false,
          description:
            'A function which returns a string value for the [`aria-label`](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-label) attribute of the `input`.',
        },
        getAriaValueText: {
          type: '((formattedValue: string, value: number, index: number) => string) | null',
          default: null,
          required: false,
          description:
            'A function which returns a string value for the [`aria-valuetext`](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-valuetext) attribute of the `input`.\nThis is important for screen reader users.',
        },
        index: {
          description:
            'The index of the thumb which corresponds to the index of its value in the\n`value` or `defaultValue` array.\nThis prop is required to support server-side rendering for range sliders\nwith multiple thumbs.',
        },
        onBlur: {
          type: 'React.FocusEventHandler<HTMLInputElement>',
          default: null,
          required: false,
          description: 'A blur handler forwarded to the `input`.',
        },
        onFocus: {
          type: 'React.FocusEventHandler<HTMLInputElement>',
          default: null,
          required: false,
          description: 'A focus handler forwarded to the `input`.',
        },
        onKeyDown: {
          type: 'React.KeyboardEventHandler<HTMLInputElement>',
          default: null,
          required: false,
          description: 'A keydown handler forwarded to the `input`.',
        },
        tabIndex: {
          type: 'number',
          default: null,
          required: false,
          description: 'Optional tab index attribute forwarded to the `input`.',
        },
        inputRef: {
          type: 'React.Ref<HTMLInputElement>',
          default: null,
          required: false,
          description: 'A ref to access the nested input element.',
        },
      },
      omit: ['key'],
    },
    Track: {
      slot: 'track',
      export: 'SliderTrack',
      description:
        'Contains the slider indicator and represents the entire range of the slider.\nRenders a `<div>` element.',
      attributes: {
        'data-dragging': 'Present while the user is dragging.',
        'data-orientation': 'Indicates the orientation of the slider.',
        'data-pending': 'Present while a `valueCommittedAction` run is pending or waiting.',
        'data-disabled': 'Present when the slider is disabled.',
        'data-valid': 'Present when the slider is in a valid state (when wrapped in Field.Root).',
        'data-invalid':
          'Present when the slider is in an invalid state (when wrapped in Field.Root).',
        'data-touched': 'Present when the slider has been touched (when wrapped in Field.Root).',
        'data-dirty': "Present when the slider's value has changed (when wrapped in Field.Root).",
        'data-focused': 'Present when the slider is focused (when wrapped in Field.Root).',
      },
      internal: ['data-filled'],
    },
    Value: {
      slot: 'value',
      export: 'SliderValue',
      description:
        'Displays the current value of the slider as text.\nRenders an `<output>` element.',
      attributes: {
        'data-dragging': 'Present while the user is dragging.',
        'data-orientation': 'Indicates the orientation of the slider.',
        'data-pending': 'Present while a `valueCommittedAction` run is pending or waiting.',
        'data-disabled': 'Present when the slider is disabled.',
        'data-valid': 'Present when the slider is in a valid state (when wrapped in Field.Root).',
        'data-invalid':
          'Present when the slider is in an invalid state (when wrapped in Field.Root).',
        'data-touched': 'Present when the slider has been touched (when wrapped in Field.Root).',
        'data-dirty': "Present when the slider's value has changed (when wrapped in Field.Root).",
        'data-focused': 'Present when the slider is focused (when wrapped in Field.Root).',
      },
      internal: ['data-filled'],
      accepted: ['aria-live'],
      props: {
        children: {
          type: '((formattedValues: readonly string[], values: readonly number[]) => React.ReactNode) | null',
          default: null,
          required: false,
          description: '',
        },
      },
    },
  },
}

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const sliderSamples = {
  value: [0, 30, [20, 60]],
  defaultValue: [undefined, 30, [20, 60]],
}

export const sliderTree: PartTree = {
  component: 'Slider',
  root: {
    part: 'Field.Root',
    when: 'field',
    children: [
      { part: 'Field.Label', children: ['Volume'] },
      {
        part: 'Root',
        keep: true,
        options: true,
        bind: { value: 'value', defaultValue: 'defaultValue' },
        children: [
          { part: 'Label', when: 'label', children: ['Volume'] },
          { part: 'Value' },
          {
            part: 'Control',
            children: [
              {
                part: 'Track',
                children: [
                  { part: 'Indicator' },
                  { part: 'Thumb', when: 'value[]', props: { index: 0 } },
                  { part: 'Thumb', when: 'value[]', props: { index: 1 } },
                  { part: 'Thumb', when: 'defaultValue[]', props: { index: 0 } },
                  { part: 'Thumb', when: 'defaultValue[]', props: { index: 1 } },
                  { part: 'Thumb', when: ['!value[]', '!defaultValue[]'] },
                ],
              },
            ],
          },
        ],
      },
      { part: 'Field.Description', children: ['How loud'] },
    ],
  },
}
