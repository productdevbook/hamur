import { isElement } from '@floating-ui/utils/dom'
import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { visuallyHidden } from '@hamur/ui-utils/visuallyHidden'
import { warn } from '@hamur/ui-utils/warn'
import {
  REASONS,
  createColorPickerChangeDetails,
  getColorAreaKeyDownValue,
  getColorAreaValueText,
  getColorChannelKeyDownValue,
  getColorChannelValueText,
  getColorPickerChannelLabel,
  getColorPickerEyeDropperColor,
  getColorPickerInputCommit,
  getColorPickerInputText,
  getColorSwatchPickerKeyDownIndex,
  getColorSwatchPickerModel,
  isColorSwatchChecked,
  parseColor,
  roundColorChannelValue,
  toNativeEvent,
} from '@hamur/ui-core'
import type {
  ColorAreaState,
  ColorChannel,
  ColorChannelState,
  ColorFormat,
  ColorPickerChangeEventDetails,
  ColorPickerChangeReason,
  ColorPickerModel,
  ColorSwatchPickerChangeReason,
  ColorSwatchPickerItem,
  Props,
  WorkingColor,
} from '@hamur/ui-core'
import { isTouchLikePointerType } from './press-and-hold'

/**
 * The DOM glue of ColorPicker, ColorSwatch and ColorSwatchPicker: the pointer session of the
 * Area, the channel sliders and the Wheel (capture, the offset of a pressed thumb, touch, the
 * commit on release), the visually hidden range inputs and their keys, Input's text rule (commit
 * on Enter, blur and paste, Escape restores), the eyedropper call, the swatch's image and the
 * swatch radio group. The adapters hold the value and the working color and bind these props.
 */

export type ColorPickerChangeDetails = ColorPickerChangeEventDetails

/** What a part asks the Root for: a new working color (`null` clears) and the commit after it. */
export interface ColorPickerActions {
  /** Applies a working color; returns whether it was kept (not canceled). */
  setColor(color: WorkingColor | null, details: ColorPickerChangeDetails): boolean
  /** Reports the end of an interaction with the current value. */
  commit(reason: ColorPickerChangeReason, event?: Event | undefined): void
}

/** The change details of a part's change. */
export function createColorPickerPartDetails(
  reason: ColorPickerChangeReason,
  color: WorkingColor | null,
  event?: Event,
  channel?: ColorChannel,
) {
  return createColorPickerChangeDetails(reason, { color, channel, event })
}

// ---------------------------------------------------------------------------------------------
// Pointer session
// ---------------------------------------------------------------------------------------------

export interface ColorPointerFinger {
  x: number
  y: number
}

type PointerReason = typeof REASONS.trackPress | typeof REASONS.drag

export interface ColorPointerParams {
  /** The element that takes the presses: the Area, the ChannelSlider or the Wheel. */
  surface: HTMLElement | null
  /** The thumb; a press on it keeps its offset to the thumb's center, so the thumb does not jump. */
  thumb: HTMLElement | null
  disabled: boolean
  readOnly: boolean
  /**
   * Applies the value under `finger` (the pointer minus the pressed thumb's offset) on `rect`, the
   * surface's box. Returns whether the change was kept.
   */
  setValueAt(
    finger: ColorPointerFinger,
    rect: DOMRect,
    reason: PointerReason,
    event: PointerEvent | TouchEvent,
  ): boolean
  /** Reports the end of a session in which a change was kept. */
  commit(reason: PointerReason, event: PointerEvent | TouchEvent): void
  setDragging(dragging: boolean): void
  /** Focuses the input a press moves focus to. */
  focus(): void
}

/** What the controller reads of a `pointerdown` on the surface. */
export interface ColorPointerDownEvent {
  readonly defaultPrevented: boolean
  readonly button: number
  readonly clientX: number
  readonly clientY: number
  readonly pointerType: string
  readonly nativeEvent: PointerEvent
  preventDefault(): void
}

function getFinger(event: TouchEvent | PointerEvent, touchId: number | null) {
  if (touchId != null && (event as TouchEvent).changedTouches) {
    const touches = (event as TouchEvent).changedTouches
    for (let i = 0; i < touches.length; i += 1) {
      if (touches[i].identifier === touchId) {
        return { x: touches[i].clientX, y: touches[i].clientY }
      }
    }
    return null
  }
  return { x: (event as PointerEvent).clientX, y: (event as PointerEvent).clientY }
}

/**
 * The pointer and touch session of a color surface (the Area's two axes, a ChannelSlider's one,
 * the Wheel's angle), modelled on Slider's control: a primary press sets the value under the
 * pointer (`track-press`) and focuses the part's input at once, a press on the thumb keeps its
 * offset to the center, movement continues with pointer capture (`drag`), and `pointerup` or
 * `pointercancel` commits. A touch is followed with the touch events too, so the browser cancelling
 * the pointer once it pans (as upstream Slider) does not end the drag.
 */
export class ColorPointerController {
  private touchId: number | null = null
  private pointerGesture = false
  private offset: ColorPointerFinger = { x: 0, y: 0 }
  private reason: PointerReason = REASONS.trackPress
  private changed = false
  private active = false

  constructor(private readonly getParams: () => ColorPointerParams) {}

  /** Listens for touches on the surface. Returns the cleanup. */
  mount(): () => void {
    const { surface } = this.getParams()
    if (!surface) {
      return () => this.stop()
    }
    const unsubscribe = addEventListener(surface, 'touchstart', this.handleTouchStart, {
      passive: true,
    })
    return () => {
      unsubscribe()
      this.stop()
    }
  }

  /** Ends a session when the part becomes disabled or read only. */
  syncDisabled(disabled: boolean) {
    if (disabled && this.active) {
      this.getParams().setDragging(false)
      this.stop()
    }
  }

  private start(finger: ColorPointerFinger, target: EventTarget | null) {
    const { thumb } = this.getParams()
    this.changed = false
    this.reason = REASONS.trackPress
    this.active = true
    if (thumb && isElement(target) && contains(thumb, target as Element)) {
      const box = thumb.getBoundingClientRect()
      this.offset = {
        x: finger.x - (box.left + box.right) / 2,
        y: finger.y - (box.top + box.bottom) / 2,
      }
      return true
    }
    this.offset = { x: 0, y: 0 }
    return false
  }

  private apply(
    finger: ColorPointerFinger,
    reason: PointerReason,
    event: PointerEvent | TouchEvent,
  ) {
    const { surface, setValueAt } = this.getParams()
    if (!surface) {
      return
    }
    const adjusted = { x: finger.x - this.offset.x, y: finger.y - this.offset.y }
    if (setValueAt(adjusted, surface.getBoundingClientRect(), reason, event)) {
      this.changed = true
      this.reason = reason
    }
  }

  /** Starts a session on a `pointerdown` in the surface. */
  pointerDown(event: ColorPointerDownEvent) {
    this.pointerGesture = false
    const params = this.getParams()
    const { surface } = params
    const target = getTarget(event.nativeEvent)
    if (
      !surface ||
      params.disabled ||
      params.readOnly ||
      event.defaultPrevented ||
      event.button !== 0 ||
      !isElement(target)
    ) {
      return
    }
    const finger = { x: event.clientX, y: event.clientY }
    const onThumb = this.start(finger, target)
    // Keeps the press from moving focus to the body and from clearing a text selection outside.
    event.preventDefault()
    params.focus()
    params.setDragging(true)
    if (!onThumb) {
      this.apply(finger, REASONS.trackPress, event.nativeEvent)
    }
    if (event.nativeEvent.pointerId != null && typeof surface.setPointerCapture === 'function') {
      try {
        surface.setPointerCapture(event.nativeEvent.pointerId)
      } catch {
        // A synthetic pointer has no active pointer to capture.
      }
    }
    // Touch and pen presses can be followed by a compatibility `touchstart` (Apple Pencil).
    this.pointerGesture = isTouchLikePointerType(event.pointerType)
    const doc = ownerDocument(surface)
    doc.addEventListener('pointermove', this.handleMove, { passive: true })
    doc.addEventListener('pointerup', this.handleEnd, { once: true })
    doc.addEventListener('pointercancel', this.handlePointerCancel, { once: true })
  }

  private handleTouchStart = (event: TouchEvent) => {
    const startedByPointer = this.pointerGesture
    this.pointerGesture = false
    const params = this.getParams()
    if (params.disabled || params.readOnly) {
      return
    }
    const touch = event.changedTouches[0]
    if (touch == null) {
      return
    }
    this.touchId = touch.identifier
    if (!startedByPointer) {
      const finger = { x: touch.clientX, y: touch.clientY }
      const onThumb = this.start(finger, getTarget(event))
      params.focus()
      params.setDragging(true)
      if (!onThumb) {
        this.apply(finger, REASONS.trackPress, event)
      }
    }
    const doc = ownerDocument(params.surface)
    doc.addEventListener('touchmove', this.handleMove, { passive: true })
    doc.addEventListener('touchend', this.handleEnd, { passive: true })
    doc.addEventListener('touchcancel', this.handleEnd, { passive: true })
  }

  private handleMove = (event: TouchEvent | PointerEvent) => {
    const finger = getFinger(event, this.touchId)
    if (finger == null) {
      return
    }
    // Another element consumed the `pointerup`.
    if (event.type === 'pointermove' && (event as PointerEvent).buttons === 0) {
      this.handleEnd(event)
      return
    }
    this.apply(finger, REASONS.drag, event)
  }

  private handleEnd = (event: TouchEvent | PointerEvent) => {
    if (getFinger(event, this.touchId) == null) {
      return
    }
    const params = this.getParams()
    params.setDragging(false)
    if (this.changed) {
      params.commit(this.reason, event)
    }
    const { surface } = params
    if ('pointerId' in event && surface?.hasPointerCapture?.(event.pointerId)) {
      surface.releasePointerCapture(event.pointerId)
    }
    this.stop()
  }

  private handlePointerCancel = (event: PointerEvent) => {
    // The browser cancels a touch pointer once it pans; the touch listeners keep the finger.
    if (this.touchId != null) {
      return
    }
    this.handleEnd(event)
  }

  private stop() {
    const doc = ownerDocument(this.getParams().surface)
    doc.removeEventListener('pointermove', this.handleMove)
    doc.removeEventListener('pointerup', this.handleEnd)
    doc.removeEventListener('pointercancel', this.handlePointerCancel)
    doc.removeEventListener('touchmove', this.handleMove)
    doc.removeEventListener('touchend', this.handleEnd)
    doc.removeEventListener('touchcancel', this.handleEnd)
    this.touchId = null
    this.pointerGesture = false
    this.changed = false
    this.active = false
  }
}

/** The fields of a `pointerdown` event, for `ColorPointerController.pointerDown`. */
export function toColorPointerDownEvent(event: any): ColorPointerDownEvent {
  const nativeEvent = toNativeEvent(event) as PointerEvent
  return {
    defaultPrevented: event.defaultPrevented,
    button: event.button,
    clientX: event.clientX,
    clientY: event.clientY,
    pointerType: event.pointerType,
    nativeEvent,
    preventDefault: () => event.preventDefault(),
  }
}

/** The center of a box, the Wheel's pivot. */
export function getColorWheelCenter(rect: {
  left: number
  top: number
  width: number
  height: number
}) {
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
}

/** The style of a surface: `touch-action: none`, a box its absolute thumb is placed in. */
export function getColorSurfaceStyle(): Record<string, string> {
  return { position: 'relative', touchAction: 'none' }
}

// ---------------------------------------------------------------------------------------------
// Range inputs
// ---------------------------------------------------------------------------------------------

export interface ColorRangeInputOptions {
  model: ColorPickerModel
  state: ColorChannelState
  orientation: 'horizontal' | 'vertical'
  id: string | undefined
  /** The picker's `aria-label`, put before the channel name. */
  label: string | undefined
  /** The Field label (or the Root's `aria-labelledby`); the input is then named by it and itself. */
  labelledBy: string | undefined
  valueText: string
  tabIndex?: number | undefined
  roleDescription?: string | undefined
}

/**
 * The props of a visually hidden `input type="range"` for one channel: the range in channel
 * units, `aria-valuenow` without float noise, the value text, the name ("Background, Hue", or the
 * Field label then the channel), `aria-readonly`, `disabled`, and no `name`.
 */
export function getColorRangeInputProps(options: ColorRangeInputOptions): Props {
  const { model, state } = options
  const now = roundColorChannelValue(state.value, state.range)
  const labelledBy = options.labelledBy
  return {
    type: 'range',
    id: options.id,
    min: state.range.min,
    max: state.range.max,
    step: state.range.step,
    value: now,
    'aria-valuenow': now,
    'aria-valuemin': state.range.min,
    'aria-valuemax': state.range.max,
    'aria-valuetext': options.valueText,
    'aria-orientation': options.orientation,
    'aria-label': labelledBy
      ? model.labels[state.channel]
      : getColorPickerChannelLabel(model, state.channel, options.label),
    'aria-labelledby': labelledBy && options.id ? `${labelledBy} ${options.id}` : undefined,
    'aria-roledescription': options.roleDescription,
    'aria-readonly': model.readOnly || undefined,
    disabled: model.disabled,
    tabIndex: options.tabIndex,
    style: { ...visuallyHidden, width: '100%', height: '100%' },
  }
}

/** The value a key gives a channel's range input, or `null` when the key does nothing. */
export function getColorRangeKeyDownValue(
  event: { key: string; shiftKey: boolean },
  state: ColorChannelState,
  rtl: boolean,
) {
  return getColorChannelKeyDownValue({
    key: event.key,
    shiftKey: event.shiftKey,
    rtl,
    value: state.value,
    range: state.range,
  })
}

/** The value text of a channel slider's or the Wheel's input; `getAriaValueText` replaces it. */
export function getColorSliderValueText(
  model: ColorPickerModel,
  channel: ColorChannel,
  getAriaValueText?: ((channel: ColorChannel, color: WorkingColor) => string) | undefined,
) {
  return getAriaValueText
    ? getAriaValueText(channel, model.color)
    : getColorChannelValueText(model, channel)
}

/**
 * The value text of an Area input: both channels after a focus from outside, the channel a key
 * just moved otherwise. `getAriaValueText` replaces it per channel.
 */
export function getColorAreaInputValueText(
  model: ColorPickerModel,
  area: ColorAreaState,
  axis: 'x' | 'y',
  changed: 'x' | 'y' | null,
  getAriaValueText?: ((channel: ColorChannel, color: WorkingColor) => string) | undefined,
) {
  if (getAriaValueText) {
    return getAriaValueText(area[axis].channel, model.color)
  }
  return getColorAreaValueText(model, area, changed === axis ? axis : null)
}

/**
 * Handles a key on an Area input: the axis key's change (a change and a commit, reason
 * `keyboard`), then focus on the input of the axis that changed. Returns the axis, or `null` when
 * the key is not an Area key.
 */
export function handleColorAreaKeyDown(options: {
  event: KeyboardEvent
  model: ColorPickerModel
  area: ColorAreaState
  rtl: boolean
  actions: ColorPickerActions
  setValues(values: { x?: number; y?: number }): WorkingColor
  focusAxis(axis: 'x' | 'y'): void
}): 'x' | 'y' | null {
  const { event, model } = options
  if (event.altKey || event.ctrlKey || event.metaKey || model.disabled) {
    return null
  }
  const result = getColorAreaKeyDownValue({
    key: event.key,
    shiftKey: event.shiftKey,
    rtl: options.rtl,
    area: options.area,
  })
  if (!result) {
    return null
  }
  event.preventDefault()
  event.stopPropagation()
  options.focusAxis(result.axis)
  if (model.readOnly) {
    return result.axis
  }
  const color = options.setValues({ [result.axis]: result.value })
  if (
    options.actions.setColor(
      color,
      createColorPickerPartDetails(REASONS.keyboard, color, event, result.channel),
    )
  ) {
    options.actions.commit(REASONS.keyboard, event)
  }
  return result.axis
}

/**
 * Handles a key on a channel slider's or the Wheel's input (upstream Slider's keys): a change
 * and a commit with reason `keyboard`. Returns whether the key was handled.
 */
export function handleColorRangeKeyDown(options: {
  event: KeyboardEvent
  model: ColorPickerModel
  state: ColorChannelState
  rtl: boolean
  actions: ColorPickerActions
  setValue(value: number): WorkingColor
}) {
  const { event, model, state } = options
  if (event.altKey || event.ctrlKey || event.metaKey || model.disabled) {
    return false
  }
  const value = getColorRangeKeyDownValue(event, state, options.rtl)
  if (value === null) {
    return false
  }
  event.preventDefault()
  event.stopPropagation()
  if (model.readOnly) {
    return true
  }
  const color = options.setValue(value)
  if (
    options.actions.setColor(
      color,
      createColorPickerPartDetails(REASONS.keyboard, color, event, state.channel),
    )
  ) {
    options.actions.commit(REASONS.keyboard, event)
  }
  return true
}

/** Focuses a range input without scrolling and without a pointer focus ring. */
export function focusColorInput(input: HTMLInputElement | null | undefined) {
  input?.focus({ preventScroll: true, focusVisible: false } as FocusOptions)
}

/** The style of the Area's thumb: absolute at the place core gives, centered on it. */
export function getColorAreaThumbStyle(area: ColorAreaState): Record<string, string> {
  return {
    position: 'absolute',
    left: area.thumbPosition.left,
    top: area.thumbPosition.top,
    translate: '-50% -50%',
  }
}

/**
 * The style of a channel slider's thumb: along the inline axis (mirrored in RTL by the inset)
 * or from the bottom when vertical.
 */
export function getColorSliderThumbStyle(
  state: ColorChannelState,
  orientation: 'horizontal' | 'vertical',
): Record<string, string> {
  const percent = `${Math.round(state.percent * 10000) / 10000}%`
  return orientation === 'vertical'
    ? { position: 'absolute', bottom: percent, left: '50%', translate: '-50% 50%' }
    : { position: 'absolute', insetInlineStart: percent, top: '50%', translate: '-50% -50%' }
}

// ---------------------------------------------------------------------------------------------
// Input
// ---------------------------------------------------------------------------------------------

export interface ColorPickerInputParams {
  model: ColorPickerModel
  /** Input's own `format`, else the Root's. */
  format: ColorFormat | undefined
  actions: ColorPickerActions
  /** Asks the adapter to render again after the text changed. */
  onTextChange(): void
}

/**
 * The text rule of `ColorPicker.Input`. While the user edits, the text is the Input's own (value
 * changes from other parts do not overwrite it); Enter commits it (`keyboard`), blur commits it
 * (`input-blur`), a paste of a whole color commits it (`input-paste`), empty text commits `null`
 * (`input-clear`), and text that does not parse is invalid and restored on blur. Escape with
 * edited text restores it and stops there; with unedited text it goes on (the popup closes).
 */
export class ColorPickerInputController {
  private text: string | null = null

  constructor(private readonly getParams: () => ColorPickerInputParams) {}

  /** The text shown: the edited text, else the value in the format. */
  getText() {
    const { model, format } = this.getParams()
    return this.text ?? getColorPickerInputText(model, format)
  }

  /** Whether edited text does not parse as a color. */
  isInvalid() {
    if (this.text == null) {
      return false
    }
    const { model } = this.getParams()
    return (
      getColorPickerInputCommit({ text: this.text, color: null, colorSpace: model.colorSpace })
        .type === 'invalid'
    )
  }

  private setText(text: string | null) {
    if (text !== this.text) {
      this.text = text
      this.getParams().onTextChange()
    }
  }

  private isEdited() {
    if (this.text == null) {
      return false
    }
    const { model, format } = this.getParams()
    return this.text !== getColorPickerInputText(model, format)
  }

  /**
   * Commits edited text; called by the Root before its popup closes, so a pending text is not
   * lost. `reason` is the change's reason.
   */
  flush(reason: ColorPickerChangeReason, event?: Event) {
    if (!this.isEdited()) {
      this.setText(null)
      return
    }
    const { model, actions } = this.getParams()
    const text = this.text ?? ''
    const result = getColorPickerInputCommit({
      text,
      color: model.empty ? null : model.color,
      colorSpace: model.colorSpace,
    })
    if (result.type === 'invalid') {
      this.setText(null)
      return
    }
    const color = result.type === 'clear' ? null : result.color
    const kept = actions.setColor(
      color,
      createColorPickerPartDetails(
        result.type === 'clear' ? REASONS.inputClear : reason,
        color,
        event,
      ),
    )
    this.setText(null)
    if (kept) {
      actions.commit(result.type === 'clear' ? REASONS.inputClear : reason, event)
    }
  }

  /** The props of the text input. `named` when the application names it. */
  getProps(options: { named: boolean }): Props {
    const { model } = this.getParams()
    const invalid = this.isInvalid()
    return {
      type: 'text',
      value: this.getText(),
      autoComplete: 'off',
      spellCheck: false,
      'aria-label': options.named ? undefined : model.labels.input,
      'aria-invalid': invalid || undefined,
      readOnly: model.readOnly,
      disabled: model.disabled,
      onChange: (event: any) => {
        if (this.getParams().model.readOnly) {
          return
        }
        this.setText((toNativeEvent(event).target as HTMLInputElement).value)
      },
      onKeyDown: (event: any) => {
        const native = toNativeEvent(event) as KeyboardEvent
        if (native.key === 'Enter') {
          if (this.isEdited()) {
            this.flush(REASONS.keyboard, native)
          }
          return
        }
        if (native.key === 'Escape' && this.isEdited()) {
          event.preventDefault()
          event.stopPropagation()
          this.setText(null)
        }
      },
      onPaste: (event: any) => {
        const native = toNativeEvent(event) as ClipboardEvent
        const params = this.getParams()
        if (params.model.readOnly || params.model.disabled) {
          return
        }
        const input = native.target as HTMLInputElement
        const pasted = native.clipboardData?.getData('text') ?? ''
        const current = this.getText()
        const start = input.selectionStart ?? current.length
        const end = input.selectionEnd ?? current.length
        const next = current.slice(0, start) + pasted + current.slice(end)
        if (parseColor(next.trim()) == null) {
          return
        }
        event.preventDefault()
        this.text = next
        this.flush(REASONS.inputPaste, native)
      },
      onBlur: (event: any) => {
        this.flush(REASONS.inputBlur, toNativeEvent(event))
      },
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Eyedropper
// ---------------------------------------------------------------------------------------------

interface EyeDropperLike {
  open(options?: { signal?: AbortSignal }): Promise<{ sRGBHex: string }>
}

/** Whether the window has the EyeDropper API. `false` without a window (on the server). */
export function isEyeDropperSupported(win: Window | null | undefined) {
  return !!win && typeof (win as any).EyeDropper === 'function'
}

export interface ColorEyeDropperParams {
  element: HTMLElement | null
  model: ColorPickerModel
  actions: ColorPickerActions
  setActive(active: boolean): void
}

/**
 * The eyedropper of `ColorPicker.EyeDropper`: on a press, `new EyeDropper().open({ signal })`;
 * the picked `sRGBHex` replaces the color and keeps its alpha (reason `eye-dropper`, then a
 * commit); an abort (the user's Escape, `abort()`, `dispose()`) changes nothing.
 */
export class ColorEyeDropperController {
  private controller: AbortController | null = null

  constructor(private readonly getParams: () => ColorEyeDropperParams) {}

  /** Opens the eyedropper; does nothing while one is open, unsupported, disabled or read only. */
  open(event?: Event) {
    const params = this.getParams()
    const { element, model } = params
    const win = element ? ownerWindow(element) : null
    if (this.controller || model.disabled || model.readOnly || !isEyeDropperSupported(win)) {
      return
    }
    const EyeDropper = (win as any).EyeDropper as new () => EyeDropperLike
    const controller = new AbortController()
    this.controller = controller
    params.setActive(true)
    let promise: Promise<{ sRGBHex: string }>
    try {
      promise = new EyeDropper().open({ signal: controller.signal })
    } catch {
      this.finish(controller)
      return
    }
    promise.then(
      (result) => {
        if (controller.signal.aborted) {
          return
        }
        this.finish(controller)
        const latest = this.getParams()
        const color = getColorPickerEyeDropperColor({
          sRGBHex: result.sRGBHex,
          color: latest.model.empty ? null : latest.model.color,
          colorSpace: latest.model.colorSpace,
        })
        if (!color) {
          return
        }
        if (
          latest.actions.setColor(
            color,
            createColorPickerPartDetails(REASONS.eyeDropper, color, event),
          )
        ) {
          latest.actions.commit(REASONS.eyeDropper, event)
        }
      },
      () => {
        this.finish(controller)
      },
    )
  }

  private finish(controller: AbortController) {
    if (this.controller === controller) {
      this.controller = null
      this.getParams().setActive(false)
    }
  }

  /** Closes an open eyedropper without a change. */
  abort() {
    const { controller } = this
    if (controller) {
      controller.abort()
      this.finish(controller)
    }
  }

  dispose() {
    const { controller } = this
    this.controller = null
    controller?.abort()
  }
}

// ---------------------------------------------------------------------------------------------
// Root
// ---------------------------------------------------------------------------------------------

/** The CSS variables of the Root and the Swatch: the color and the color at alpha 1. */
export function getColorStyle(css: string, cssOpaque: string): Record<string, string> {
  return { '--color': css, '--color-opaque': cssOpaque }
}

/**
 * Whether a part has a name of its own: `aria-label`, `aria-labelledby` or text that is not
 * blank (an image child without text keeps the generated name).
 */
export function isColorPickerPartNamed(options: {
  label?: unknown
  labelledBy?: unknown
  text: string | null | undefined
}) {
  return options.label != null || options.labelledBy != null || (options.text ?? '').trim() !== ''
}

/** The element an invalid submit focuses: the Trigger, else the Area's x input, else Input. */
export function getColorPickerFocusTarget(elements: {
  trigger: HTMLElement | null
  areaX: HTMLElement | null
  input: HTMLElement | null
}) {
  const { trigger, areaX, input } = elements
  return [trigger, areaX, input].find((element) => element?.isConnected) ?? null
}

/**
 * The element the popup focuses when it opens: the first of `candidates` (the Area's x input,
 * then Input) inside the popup and enabled; `null` lets the Popover decide.
 */
export function getColorPickerInitialFocus(
  popup: Element | null,
  candidates: readonly (HTMLElement | null)[],
) {
  if (!popup) {
    return null
  }
  return (
    candidates.find(
      (element) => !!element && contains(popup, element) && !(element as HTMLInputElement).disabled,
    ) ?? null
  )
}

/** Watches the form of a hidden input and calls `onReset` on its `reset`. */
export class FormResetListener {
  private form: HTMLFormElement | null = null

  constructor(private readonly onReset: (event: Event) => void) {}

  sync(input: HTMLInputElement | null) {
    const form = input?.form ?? null
    if (form === this.form) {
      return
    }
    this.form?.removeEventListener('reset', this.handleReset)
    this.form = form
    form?.addEventListener('reset', this.handleReset)
  }

  private handleReset = (event: Event) => {
    this.onReset(event)
  }

  dispose() {
    this.form?.removeEventListener('reset', this.handleReset)
    this.form = null
  }
}

const VALUE_WARNING =
  'ColorPicker: the controlled `value` is not a CSS color, so the picker shows no color. ' +
  'Pass a color string such as `#6699cc` or `oklch(60% 0.1 250)`, or `null` for no color.'

/** Warns once (development only) when a given value does not parse. */
export function checkColorPickerValue(value: string | null | undefined) {
  if (process.env.NODE_ENV === 'production') {
    return
  }
  if (value != null && parseColor(value) == null) {
    warn(VALUE_WARNING)
  }
}

/** Whether focus moving to `next` stays in the picker: in the Root or in its popup. */
export function isFocusInColorPicker(
  next: EventTarget | null,
  elements: readonly (Element | null | undefined)[],
) {
  return elements.some((element) => !!element && contains(element, next as Element | null))
}

// ---------------------------------------------------------------------------------------------
// ColorSwatchPicker
// ---------------------------------------------------------------------------------------------

export interface ColorSwatchPickerParams {
  value: string | null
  disabled: boolean
  readOnly: boolean
  loopFocus: boolean
  rtl: boolean
  format: ColorFormat | undefined
  /** Asks for an item's color; returns whether it was kept. */
  select(value: string, reason: ColorSwatchPickerChangeReason, event: Event): boolean
  /** Called when the registered items change, so the adapter can render the tab stop. */
  onItemsChange(items: readonly ColorSwatchPickerItem[]): void
}

interface SwatchRecord extends ColorSwatchPickerItem {
  element: HTMLElement
}

/**
 * The swatch radio group: the items in document order, the checked item by parsed equality, the
 * roving tab stop, RadioGroup's keys (arrows move and check, wrapping with `loopFocus`, Space
 * checks, Enter does nothing) and the press.
 */
export class ColorSwatchPickerController {
  private records: SwatchRecord[] = []

  constructor(private readonly getParams: () => ColorSwatchPickerParams) {}

  /** Registers an item's element; returns the cleanup. */
  registerItem(element: HTMLElement, value: string, disabled: boolean) {
    const record: SwatchRecord = { element, value, disabled }
    this.records = this.records.filter((item) => item.element !== element)
    this.records.push(record)
    this.records.sort((a, b) =>
      a.element.compareDocumentPosition(b.element) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
    )
    this.notify()
    return () => {
      this.records = this.records.filter((item) => item !== record)
      this.notify()
    }
  }

  private notify() {
    this.getParams().onItemsChange(this.getItems())
  }

  getItems(): ColorSwatchPickerItem[] {
    return this.records.map(({ value, disabled }) => ({ value, disabled }))
  }

  /** The element of the item that holds the tab stop. */
  getTabStopElement() {
    const params = this.getParams()
    const model = getColorSwatchPickerModel({
      value: params.value,
      items: this.records,
      disabled: params.disabled,
      format: params.format,
    })
    return this.records[model.tabStopIndex]?.element ?? null
  }

  private indexOf(element: Element | null) {
    return this.records.findIndex((item) => item.element === element)
  }

  /**
   * The props of an item: `role="radio"`, `aria-checked`, its name unless `named`, the roving
   * `tabIndex` (`tabStop` from the model), `--color`, and the press and key handlers.
   */
  getItemProps(options: {
    value: string
    disabled: boolean
    tabStop: boolean
    label: string
    named: boolean
    css: string
  }): Props {
    const params = this.getParams()
    const checked = isColorSwatchChecked(options.value, params.value, params.format)
    const disabled = params.disabled || options.disabled
    return {
      role: 'radio',
      'aria-checked': checked,
      'aria-disabled': disabled || undefined,
      'aria-label': options.named ? undefined : options.label,
      tabIndex: options.tabStop && !params.disabled ? 0 : -1,
      style: { '--color': options.css },
      onClick: (event: any) => {
        const latest = this.getParams()
        if (latest.disabled || latest.readOnly || options.disabled) {
          return
        }
        latest.select(options.value, REASONS.itemPress, toNativeEvent(event))
      },
      onKeyDown: (event: any) =>
        this.handleKeyDown(
          toNativeEvent(event) as KeyboardEvent,
          event.currentTarget as Element,
          options,
        ),
    }
  }

  private handleKeyDown(
    event: KeyboardEvent,
    target: Element,
    options: { value: string; disabled: boolean },
  ) {
    const params = this.getParams()
    if (event.altKey || event.ctrlKey || event.metaKey || params.disabled) {
      return
    }
    if (event.key === 'Enter') {
      event.preventDefault()
      return
    }
    if (event.key === ' ') {
      event.preventDefault()
      if (!params.readOnly && !options.disabled) {
        params.select(options.value, REASONS.keyboard, event)
      }
      return
    }
    const index = this.indexOf(target)
    if (index === -1) {
      return
    }
    const next = getColorSwatchPickerKeyDownIndex({
      key: event.key,
      index,
      items: this.records,
      rtl: params.rtl,
      loopFocus: params.loopFocus,
    })
    if (next === null) {
      if (event.key.startsWith('Arrow')) {
        event.preventDefault()
      }
      return
    }
    event.preventDefault()
    if (params.readOnly) {
      return
    }
    const record = this.records[next]
    record.element.focus()
    params.select(record.value, REASONS.keyboard, event)
  }
}
