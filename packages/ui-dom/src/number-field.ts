import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { mergeCleanups } from '@hamur/ui-utils/mergeCleanups'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { platform } from '@hamur/ui-utils/platform'
import { activeElement, getTarget } from '@hamur/ui-utils/shadowDom'
import { Timeout } from '@hamur/ui-utils/useTimeout'
import { warn } from '@hamur/ui-utils/warn'
import {
  REASONS,
  createFieldFocusTracker,
  createGenericEventDetails,
  formatNumberFieldValue,
  getAllowedNonNumericKeys,
  getNumberFieldBlurAction,
  getNumberFieldChangeAction,
  getNumberFieldInputMode,
  getNumberFieldKeyDownAction,
  getNumberFieldPasteResult,
  getNumberFieldRange,
  getNumberFieldScrubStep,
  getNumberFieldStepAmount,
  getNumberFieldWheelDirection,
  getSteppedValue,
  isNumberFieldAtBoundary,
  parseNumber,
  resolveNumberFieldStep,
  resolveNumberFieldValue,
  shouldRenderScrubCursor,
  wrapScrubCursorCoordinate,
} from '@hamur/ui-core'
import type { NumberFieldDirection, NumberFieldKeyState } from '@hamur/ui-core'
import {
  defineOptions,
  definePrimitive,
  fieldControl,
  hiddenInput,
  opt,
  pressable,
} from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  ChangeAction,
  Context,
  FieldState,
  PartContext,
  ResolvedOptions,
} from '@hamur/ui-core/primitive/index'
import { PressAndHoldController, isTouchLikePointerType } from './press-and-hold'
import type { FieldLike, FieldControlInput } from './primitive/fieldControl'
import type { PartTree } from '@hamur/ui-core/primitive/index'

/** Calculates the bounds the virtual cursor wraps within, as absolute edge coordinates. */
export function getViewportRect(teleportDistance: number | undefined, scrubAreaEl: HTMLElement) {
  const win = ownerWindow(scrubAreaEl)

  if (teleportDistance != null) {
    const rect = scrubAreaEl.getBoundingClientRect()
    return {
      left: rect.left - teleportDistance / 2,
      top: rect.top - teleportDistance / 2,
      right: rect.right + teleportDistance / 2,
      bottom: rect.bottom + teleportDistance / 2,
    }
  }

  const vV = win.visualViewport

  if (vV) {
    return {
      left: vV.offsetLeft,
      top: vV.offsetTop,
      right: vV.offsetLeft + vV.width,
      bottom: vV.offsetTop + vV.height,
    }
  }

  return {
    left: 0,
    top: 0,
    right: win.document.documentElement.clientWidth,
    bottom: win.document.documentElement.clientHeight,
  }
}

/**
 * Programmatic focus leaves the caret at the start (Chrome/Firefox) or selects the whole value
 * (Safari). Store the caret at the end before focusing: every engine restores the stored
 * selection on `focus()`, and a selection the consumer sets in `onFocus` still wins.
 */
export function focusInputAtEnd(input: HTMLInputElement | null) {
  if (!input) {
    return
  }
  const length = input.value.length
  input.setSelectionRange(length, length)
  input.focus()
}

export interface NumberFieldWheelParams {
  /** The latest step for the wheel turn, or `false` when the change was vetoed. */
  step(options: { direction: NumberFieldDirection; event: WheelEvent }): boolean
}

/**
 * Steps the value with the mouse wheel while the input is focused. The listener is native and
 * non-passive so it can prevent page scrolling (React's `onWheel` is passive). Returns the
 * cleanup.
 */
export function registerNumberFieldWheel(
  input: HTMLInputElement,
  getParams: () => NumberFieldWheelParams,
): () => void {
  function handleWheel(event: WheelEvent) {
    if (activeElement(ownerDocument(input)) !== input) {
      return
    }

    const direction = getNumberFieldWheelDirection(event)
    if (direction === null) {
      return
    }

    // Prevent the default behavior to avoid scrolling the page.
    event.preventDefault()
    getParams().step({ direction, event })
  }

  return addEventListener(input, 'wheel', handleWheel)
}

function preventSingleTouchStart(event: TouchEvent) {
  if (event.touches.length === 1) {
    event.preventDefault()
  }
}

/** The touch listener that stops the page scrolling while a scrub starts. Returns the cleanup. */
export function registerScrubAreaTouchPrevent(element: HTMLElement): () => void {
  return addEventListener(element, 'touchstart', preventSingleTouchStart)
}

export interface NumberFieldScrubParams {
  scrubArea: HTMLElement | null
  /** The virtual cursor, when rendered. */
  cursor: HTMLElement | null
  input: HTMLInputElement | null
  direction: 'horizontal' | 'vertical'
  pixelSensitivity: number
  teleportDistance: number | undefined
  /** Whether the scrub area ignores pointers. */
  disabled: boolean
  /**
   * Sets the scrub area's and the root's scrubbing state. The adapter must apply it
   * synchronously: the controller moves the cursor, which renders with it, right after.
   */
  setScrubbing(scrubbing: boolean): void
  /** Clears the root's scrubbing state without touching the scrub area's own. */
  setRootScrubbing(scrubbing: boolean): void
  setTouchInput(isTouch: boolean): void
  setPointerLockDenied(denied: boolean): void
  focusInput(): void
  getStepAmount(event: PointerEvent): number
  /** Applies one step: marks the input synced and increments. */
  step(amount: number, direction: NumberFieldDirection, event: PointerEvent): void
  /** Commits the value when the scrub ends. */
  commit(event: PointerEvent): void
}

/** The scrub area: click and drag to change the value, with pointer lock and a virtual cursor. */
export class NumberFieldScrubController {
  private isScrubbing = false
  private pointerId = 0
  private didMove = false
  private pointerDownTarget: EventTarget | null = null
  private nativeClickReceived = false
  private cursorCoords = { x: 0, y: 0 }
  private pendingPointer: { clientX: number; clientY: number } | null = null
  private readonly exitPointerLockTimeout = Timeout.create()
  private readonly syntheticClickTimeout = Timeout.create()

  constructor(private readonly getParams: () => NumberFieldScrubParams) {}

  /** The browser's click reached the scrub area, so none needs to be synthesized. */
  clickCapture() {
    this.nativeClickReceived = true
  }

  private updateCursorTransform(cursor: HTMLElement, x: number, y: number) {
    // Invert the visual viewport scale so the cursor matches the OS cursor, which doesn't
    // scale with the content on pinch-zoom.
    const scale = ownerWindow(cursor).visualViewport?.scale ?? 1
    cursor.style.transform = `translate3d(${x}px,${y}px,0) scale(${1 / scale})`
  }

  private moveCursor({ movementX, movementY }: PointerEvent) {
    const { cursor, scrubArea, teleportDistance } = this.getParams()

    if (!cursor || !scrubArea) {
      return
    }

    const rect = getViewportRect(teleportDistance, scrubArea)
    const coords = this.cursorCoords

    const newCoords = {
      x: wrapScrubCursorCoordinate(
        Math.round(coords.x + movementX),
        cursor.offsetWidth / 2,
        rect.left,
        rect.right,
      ),
      y: wrapScrubCursorCoordinate(
        Math.round(coords.y + movementY),
        cursor.offsetHeight / 2,
        rect.top,
        rect.bottom,
      ),
    }

    this.cursorCoords = newCoords
    this.updateCursorTransform(cursor, newCoords.x, newCoords.y)
  }

  private changeScrubbing(scrubbing: boolean, { clientX, clientY }: PointerEvent) {
    const params = this.getParams()
    params.setScrubbing(scrubbing)

    // Read after the state applied: the cursor renders with it.
    const cursor = this.getParams().cursor
    this.pendingPointer = scrubbing && !cursor ? { clientX, clientY } : null
    if (!cursor || !scrubbing) {
      return
    }
    this.placeCursor(cursor, clientX, clientY)
  }

  private placeCursor(cursor: HTMLElement, clientX: number, clientY: number) {
    const initialCoords = {
      x: clientX - cursor.offsetWidth / 2,
      y: clientY - cursor.offsetHeight / 2,
    }

    this.cursorCoords = initialCoords
    this.updateCursorTransform(cursor, initialCoords.x, initialCoords.y)
  }

  /** The cursor rendered after the scrub started (a renderer that commits later): it is placed. */
  cursorMounted() {
    const cursor = this.getParams().cursor
    const pointer = this.pendingPointer
    this.pendingPointer = null
    if (cursor && pointer && this.isScrubbing)
      this.placeCursor(cursor, pointer.clientX, pointer.clientY)
  }

  /** Starts a scrub on a pointer press in the scrub area. */
  async pointerDown(event: {
    defaultPrevented: boolean
    button: number
    pointerType: string
    nativeEvent: PointerEvent
    preventDefault(): void
  }) {
    const params = this.getParams()
    if (event.defaultPrevented || event.button || params.disabled) {
      return
    }

    if (this.isScrubbing && this.pointerId !== event.nativeEvent.pointerId) return
    const isTouch = event.pointerType === 'touch'
    params.setTouchInput(isTouch)

    if (event.pointerType === 'mouse') {
      event.preventDefault()
      params.focusInput()
    }

    this.pointerId = event.nativeEvent.pointerId
    this.isScrubbing = true
    this.didMove = false
    this.nativeClickReceived = false
    this.syntheticClickTimeout.clear()
    this.pointerDownTarget = getTarget(event.nativeEvent)
    this.changeScrubbing(true, event.nativeEvent)

    // WebKit causes significant layout shift with the native message, so we can't use it.
    if (!isTouch && !platform.engine.webkit) {
      try {
        // Avoid non-deterministic errors in testing environments. This error sometimes
        // appears:
        // "The root document of this element is not valid for pointer lock."
        await ownerDocument(this.getParams().scrubArea).body.requestPointerLock()
        this.getParams().setPointerLockDenied(false)
      } catch {
        this.getParams().setPointerLockDenied(true)
      } finally {
        // Re-emit the scrubbing state to reflect the resolved pointer-lock result on the cursor.
        if (this.isScrubbing) {
          this.changeScrubbing(true, event.nativeEvent)
        }
      }
    }
  }

  /**
   * Listens for the pointer while a scrub is active. Returns the cleanup. Call it when scrubbing
   * starts, and clean up when it ends or the scrub area becomes inactive.
   */
  registerGlobalListeners(): (() => void) | undefined {
    const initial = this.getParams()
    // Only listen while actively scrubbing; avoids unrelated pointerup events committing.
    if (!initial.input || initial.disabled) {
      return undefined
    }

    let cumulativeDelta = 0

    const handlePointerUp = (event: PointerEvent) => {
      if (!this.isScrubbing || this.pointerId !== event.pointerId) return
      const handler = () => {
        const params = this.getParams()
        try {
          ownerDocument(params.scrubArea).exitPointerLock()
        } catch {
          // Ignore errors.
        } finally {
          this.isScrubbing = false
          this.changeScrubbing(false, event)
          if (event.type === 'pointercancel') {
            this.pointerDownTarget = null
            return
          }
          params.commit(event)

          // Dispatch a click if no movement happened. While the pointer is locked, the
          // browser targets its click at the lock element instead of the scrub area.
          // Without a lock (WebKit, or a denied request) the native click still arrives,
          // and it is dispatched after pointerup in the same task, so wait one task and
          // only synthesize the click if the native one didn't reach the scrub area.
          const pointerDownTarget = this.pointerDownTarget
          const input = params.input
          if (!this.didMove && pointerDownTarget != null && input) {
            const MouseEventConstructor = ownerWindow(input).MouseEvent
            this.syntheticClickTimeout.start(0, () => {
              if (this.nativeClickReceived) {
                return
              }
              pointerDownTarget.dispatchEvent(
                new MouseEventConstructor('click', {
                  bubbles: true,
                  cancelable: true,
                }),
              )
            })
          }

          this.didMove = false
          this.pointerDownTarget = null
        }
      }

      if (platform.engine.gecko) {
        // Firefox needs a small delay here when soft-clicking as the pointer
        // lock will not release otherwise.
        this.exitPointerLockTimeout.start(20, handler)
      } else {
        handler()
      }
    }

    const handlePointerMove = (event: PointerEvent) => {
      // The listeners can tear down and re-run without unmounting (`<Activity>`), which clears
      // this flag while scrubbing stays `true`. It is the source of truth for whether a pointer
      // is actually down.
      if (!this.isScrubbing || this.pointerId !== event.pointerId) {
        return
      }

      // Prevent text selection.
      event.preventDefault()

      this.moveCursor(event)

      const params = this.getParams()
      const result = getNumberFieldScrubStep({
        cumulativeDelta,
        movementX: event.movementX,
        movementY: event.movementY,
        direction: params.direction,
        pixelSensitivity: params.pixelSensitivity,
        getStepAmount: () => params.getStepAmount(event),
      })

      cumulativeDelta = result.cumulativeDelta
      if (result.moved) {
        this.didMove = true
      }
      if (result.step) {
        params.step(result.step.amount, result.step.direction, event)
      }
    }

    const win = ownerWindow(initial.input)
    const unsubscribe = mergeCleanups(
      addEventListener(win, 'pointerup', handlePointerUp, true),
      addEventListener(win, 'pointercancel', handlePointerUp, true),
      addEventListener(win, 'pointermove', handlePointerMove, true),
    )

    return () => {
      this.exitPointerLockTimeout.clear()
      unsubscribe()
    }
  }

  /**
   * The scrub area unmounts mid-scrub: release the pointer lock and clear the root's scrubbing
   * state so it doesn't stay stuck. No commit: there's no pointer release here.
   */
  dispose() {
    this.syntheticClickTimeout.clear()
    if (this.isScrubbing) {
      const params = this.getParams()
      this.isScrubbing = false
      params.setRootScrubbing(false)
      try {
        ownerDocument(params.scrubArea).exitPointerLock()
      } catch {
        // Ignore errors.
      }
    }
  }
}

/** What the renderer gives the root. */
export interface NumberFieldRenderer {
  /** Commits the renderer's pending updates synchronously: the scrub cursor renders with them. */
  flushSync?: ((fn: () => void) => void) | undefined
  /** The component stack a development warning ends with, when the renderer has one. */
  ownerStack?: (() => string | null | undefined) | undefined
}

/** The extra field of `onValueChange`'s details: a step carries its direction. */
export interface NumberFieldChangeExtra {
  direction?: NumberFieldDirection | undefined
}

/** The details of `onValueCommitted`, a generic event's. */
export interface NumberFieldCommitDetails {
  reason: string
  event: Event
}
const numberFieldOptions = /* @__PURE__ */ defineOptions({
  id: /* @__PURE__ */ opt.id({ doc: 'The id of the input element.' }),
  min: /* @__PURE__ */ opt.number({ doc: 'The minimum value of the input element.' }),
  max: /* @__PURE__ */ opt.number({ doc: 'The maximum value of the input element.' }),
  allowOutOfRange: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'When true, direct text entry may be outside the `min`/`max` range without clamping, so native range underflow/overflow validation can occur. Step-based interactions (keyboard arrows, buttons, wheel, scrub) still clamp.',
  }),
  smallStep: /* @__PURE__ */ opt.number({
    default: 0.1,
    doc: 'The small step value of the input element when incrementing while the alt key is held. Snaps to multiples of this value when `snapOnStep` is enabled.',
  }),
  step: /* @__PURE__ */ opt.value<number | 'any'>({
    default: 1,
    doc: 'Amount to increment and decrement with the buttons and arrow keys, or to scrub with pointer movement in the scrub area.',
  }),
  largeStep: /* @__PURE__ */ opt.number({
    default: 10,
    doc: 'The large step value of the input element when incrementing while the shift key is held. Snaps to multiples of this value when `snapOnStep` is enabled.',
  }),
  required: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the user must enter a value before submitting a form.',
  }),
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the component should ignore user interaction.',
  }),
  readOnly: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the user should be unable to change the field value.',
  }),
  name: /* @__PURE__ */ opt.string({ doc: 'Identifies the field when a form is submitted.' }),
  form: /* @__PURE__ */ opt.string({ doc: 'Identifies the form that owns the hidden input.' }),
  value: /* @__PURE__ */ opt.lazyAction(
    /* @__PURE__ */ opt.value<number | null, string, NumberFieldChangeExtra>({
      controlled: true,
      default: null,
      reasons: [
        REASONS.inputChange,
        REASONS.inputClear,
        REASONS.inputBlur,
        REASONS.inputPaste,
        REASONS.keyboard,
        REASONS.incrementPress,
        REASONS.decrementPress,
        REASONS.wheel,
        REASONS.scrub,
        REASONS.none,
      ],
      details: /* @__PURE__ */ opt.details<NumberFieldChangeExtra>(),
      doc: 'The raw numeric value of the field.',
    }),
    'committed',
  ),
  valueCommittedAction: /* @__PURE__ */ opt.value<
    ChangeAction<number | null, NumberFieldCommitDetails>
  >({
    action: true,
    doc: 'An async function run after `onValueCommitted` with the committed value and its details, which carry a `signal`. While its promise is pending, the parts of the field have `data-pending`; when it rejects, the field shows the last confirmed value again.',
  }),
  onActionError: /* @__PURE__ */ opt.value<
    (error: unknown, details: NumberFieldCommitDetails) => void
  >({
    doc: 'Called with the reason when `valueCommittedAction` fails. Without it, the error is reported with `reportError`.',
  }),
  allowWheelScrub: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether to allow the user to scrub the input value with the mouse wheel while focused and hovering over the input.',
  }),
  snapOnStep: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the value should snap to the nearest step when incrementing or decrementing.',
  }),
  format: /* @__PURE__ */ opt.value<Intl.NumberFormatOptions | undefined>({
    doc: 'Options to format the input value.',
  }),
  onValueCommitted: /* @__PURE__ */ opt.callback<
    (value: number | null, details: NumberFieldCommitDetails) => void
  >({ doc: 'Callback function that is fired when the value is committed.' }),
  locale: /* @__PURE__ */ opt.value<Intl.LocalesArgument | undefined>({
    doc: "The locale of the input element. Defaults to the user's runtime locale.",
  }),
  renderer: /* @__PURE__ */ opt.value<NumberFieldRenderer | undefined>(),
})

const stepperProps = /* @__PURE__ */ defineOptions({
  disabled: /* @__PURE__ */ opt.boolean({
    doc: 'Whether the component should ignore user interaction.',
  }),
  nativeButton: /* @__PURE__ */ opt.boolean({
    default: true,
    doc: 'Whether the component renders a native `<button>` element when replacing it via the `render` prop.',
  }),
})

const scrubAreaProps = /* @__PURE__ */ defineOptions({
  direction: /* @__PURE__ */ opt.enum(['horizontal', 'vertical'] as const, {
    default: 'horizontal',
    doc: 'Cursor movement direction in the scrub area.',
  }),
  pixelSensitivity: /* @__PURE__ */ opt.number({
    default: 2,
    doc: 'Determines how many pixels the cursor must move before the value changes. A higher value will make scrubbing less sensitive.',
  }),
  teleportDistance: /* @__PURE__ */ opt.number({
    doc: 'If specified, determines the distance that the cursor may move from the center of the scrub area before it will loop back around.',
  }),
})

type NumberFieldOptions = ResolvedOptions<typeof numberFieldOptions>

const numberFieldState = () => ({
  /** The text the user typed or pasted and has not committed; `null` while it shows the value. */
  typed: null as string | null,
  scrubbing: false,
  touchInput: false,
  pointerLockDenied: false,
  /** The scrub area scrubbing, while one is. */
  scrubArea: null as Element | null,
  ios: false,
})

/** The state as the slots read it. */
export interface NumberFieldView {
  readonly value: number | null
  readonly pending?: boolean
  readonly actionError?: unknown
  readonly typed: string | null
  readonly scrubbing: boolean
  readonly touchInput: boolean
  readonly pointerLockDenied: boolean
  readonly scrubArea: Element | null
  readonly ios: boolean
  readonly field: FieldState
  readonly inputElement: HTMLInputElement | undefined
  readonly controlElement: HTMLElement | undefined
}

const present = (flag: unknown) => (flag ? '' : undefined)
const rangeOf = (options: NumberFieldOptions) => getNumberFieldRange(options.min, options.max)
const isDisabled = (state: NumberFieldView, options: NumberFieldOptions) =>
  options.disabled || state.field.disabled
/** The text the input shows: what the user typed, else the formatted value. */
const inputValueOf = (state: NumberFieldView, options: NumberFieldOptions) =>
  state.typed ?? formatNumberFieldValue(state.value, options.locale, options.format)
const stepsOf = (options: NumberFieldOptions) => ({
  step: resolveNumberFieldStep(options.step),
  smallStep: options.smallStep,
  largeStep: options.largeStep,
})
const allowedKeysOf = (options: NumberFieldOptions) =>
  getAllowedNonNumericKeys(
    options.locale,
    options.format,
    rangeOf(options).minWithDefault,
    options.allowOutOfRange,
  )

type StepperFlags = { disabled?: boolean | undefined; nativeButton?: boolean | undefined }
type ScrubFlags = {
  direction?: 'horizontal' | 'vertical' | undefined
  pixelSensitivity?: number | undefined
  teleportDistance?: number | undefined
}

const stepperDisabled =
  (isIncrement: boolean) =>
  (state: NumberFieldView, options: NumberFieldOptions, props: StepperFlags) =>
    Boolean(props.disabled) ||
    isDisabled(state, options) ||
    isNumberFieldAtBoundary(state.value, isIncrement, rangeOf(options))

const styleHooks = {
  'data-disabled': (state: NumberFieldView, options: NumberFieldOptions) =>
    present(isDisabled(state, options)),
  'data-readonly': (_: NumberFieldView, options: NumberFieldOptions) => present(options.readOnly),
  'data-required': (_: NumberFieldView, options: NumberFieldOptions) => present(options.required),
  'data-scrubbing': (state: NumberFieldView) => present(state.scrubbing),
  'data-pending': (state: NumberFieldView) => present(state.pending === true),
}

const partState = (state: NumberFieldView, options: NumberFieldOptions) => ({
  disabled: isDisabled(state, options),
  readOnly: options.readOnly,
  required: options.required,
  value: state.value,
  inputValue: inputValueOf(state, options),
  scrubbing: state.scrubbing,
  pending: state.pending === true,
  actionError: state.actionError,
})

/**
 * Whether the virtual cursor of the scrub area `area` renders: while a mouse scrubs in it with the
 * pointer locked.
 */
export function isNumberFieldScrubCursorShown(state: NumberFieldView, area: Element | null) {
  return shouldRenderScrubCursor({
    isScrubbing: state.scrubbing && area !== null && state.scrubArea === area,
    isWebKit: platform.engine.webkit,
    isTouchInput: state.touchInput,
    isPointerLockDenied: state.pointerLockDenied,
  })
}

export interface NumberFieldApi {
  /** Focuses the input with the caret at its end. */
  focusInput(): void
  /** Shows the value in place of the typed text. */
  syncText(): void
  /** `onValueCommitted` with a generic event's details. */
  commit(value: number | null, reason: string, event: Event | undefined): void
  /** The parts' elements (their `bind`); each returns its detach. */
  attachRoot(element: Element, part: PartContext): () => void
  attachInput(element: HTMLInputElement, part: PartContext): () => void
  attachStepper(element: HTMLElement, part: PartContext, isIncrement: boolean): () => void
  attachScrubArea(element: HTMLElement, part: PartContext): () => void
  attachCursor(element: HTMLElement): () => void
  /** The input's events. */
  inputFocus(event: FocusEvent): void
  inputBlur(event: FocusEvent): void
  inputChange(event: Event, element: HTMLInputElement): void
  inputKeyDown(event: KeyboardEvent, element: HTMLInputElement): void
  inputPaste(event: ClipboardEvent, element: HTMLInputElement): void
  /** The hidden input's `change`: the browser's autofill. */
  hiddenInputChange(event: Event, element: HTMLInputElement): void
  /** A stepper button's events. */
  stepperPointerDown(event: PointerEvent, isIncrement: boolean): void
  stepperClick(event: MouseEvent, isIncrement: boolean): void
  stepperEvent(event: Event, isIncrement: boolean): void
  /** The scrub area's events. */
  scrubPointerDown(event: PointerEvent, element: Element): void
  scrubClickCapture(element: Element): void
}

interface NumberFieldRuntime {
  readonly api: NumberFieldApi
  destroy(): void
}

type NumberFieldContext = Context<
  typeof numberFieldOptions,
  ReturnType<typeof numberFieldState> & { field: FieldState }
>

const NOOP = () => {}
const pressReason = (isIncrement: boolean) =>
  isIncrement ? REASONS.incrementPress : REASONS.decrementPress

/**
 * NumberField's events in the order upstream's Root, Input, stepper buttons and scrub area ran
 * them, over what their refs held: the value the last commit rendered (`valueRef`, raised by a
 * stepper's sync of typed text), the last value a change stored (`lastChangedValueRef`), whether
 * a change waits for its commit, and the caret a paste moves.
 */
function createNumberFieldRuntime(context: NumberFieldContext): NumberFieldRuntime {
  const { instance } = context
  const state = context.state as unknown as NumberFieldView
  const options = () => context.options as NumberFieldOptions
  const set = context.set as (key: string, value: unknown) => void
  let rendered = state.value
  let valueRef = state.value
  let lastChanged: number | null = null
  let pendingCommit = false
  let pendingCaret: number | null = null
  // The typed text still shows but no longer counts as the user's input: the next value change or
  // blur replaces it, as upstream's input sync did after a blur that kept the text.
  let stale = false
  let input: HTMLInputElement | null = null
  let cursor: HTMLElement | null = null
  // Each area's controller, and what syncs its listeners with the state and its props.
  const scrubAreas = new Map<Element, { scrub: NumberFieldScrubController; update(): void }>()
  const steppers = new Map<boolean, PressAndHoldController>()

  const flush = (fn: () => void) => {
    const flushSync = options().renderer?.flushSync
    if (flushSync) flushSync(fn)
    else fn()
  }
  const synced = () => state.typed === null || stale
  const draftMessage = 'Please enter a number.'
  const setDraftValidity = (invalid: boolean) => {
    const hidden = state.inputElement
    if (!hidden) return
    if (invalid ? hidden.validity.customError : hidden.validationMessage !== draftMessage) return
    hidden.setCustomValidity(invalid ? draftMessage : '')
    void hidden.form
  }
  const sync = () => {
    setDraftValidity(false)
    stale = false
    set('typed', null)
  }
  /** Keeps the typed text shown but no longer as manual input (upstream's `allowInputSync`). */
  const release = () => {
    if (state.typed !== null) stale = true
  }
  /** Shows `text`, or the formatted value when they are the same, as no longer manual input. */
  const show = (text: string) => {
    if (text === formatNumberFieldValue(state.value, options().locale, options().format)) sync()
    else {
      setDraftValidity(false)
      set('typed', text)
      stale = true
    }
  }
  const fieldApi = () =>
    instance.api as unknown as {
      fieldScope(): FieldLike | undefined
      fieldForm(): FieldControlInput['form'] | undefined
      holdFieldChange(held: boolean): void
    }
  const field = () => fieldApi().fieldScope()
  let trackFocus: ((focused: boolean) => void) | undefined
  const focusField = (focused: boolean) => {
    const scope = field()
    if (!scope) return
    trackFocus ??= createFieldFocusTracker(
      () => isDisabled(state, options()),
      scope.focusOwnerRef as never,
      (next) => field()?.setFocused(next),
    )
    trackFocus(focused)
  }
  const isLocked = () => isDisabled(state, options()) || options().readOnly
  const getStepAmount = (event?: NumberFieldKeyState) =>
    getNumberFieldStepAmount(event, stepsOf(options()))
  const stepperDisabledOf = (isIncrement: boolean) => {
    const slot = isIncrement ? 'increment' : 'decrement'
    const props = (instance.part(slot as never).props ?? {}) as StepperFlags
    return stepperDisabled(isIncrement)(state, options(), props)
  }

  // After a commit that rendered the value (the root's, or the input's when the root has no element).
  const committed = () => {
    if (stale && state.value !== rendered) sync()
    rendered = state.value
    valueRef = state.value
  }

  function commit(value: number | null, reason: string, event: Event | undefined) {
    pendingCommit = false
    const details = createGenericEventDetails(reason, event)
    options().onValueCommitted?.(value, details)
    context.change('value', value, {
      reason: reason as never,
      event,
      shared: details as never,
      commit: true,
    })
  }

  /** Validates (clamps, snaps, rounds) and stores a value, unless the change is canceled. */
  function setValue(
    value: number | null,
    reason: string,
    event: Event | undefined,
    direction?: NumberFieldDirection,
  ) {
    const opts = options()
    const resolved = resolveNumberFieldValue({
      value,
      currentValue: rendered,
      reason,
      direction,
      keyState: event as NumberFieldKeyState | undefined,
      steps: stepsOf(opts),
      range: rangeOf(opts),
      format: opts.format,
      snapOnStep: opts.snapOnStep,
      allowOutOfRange: opts.allowOutOfRange,
      hasManualInput: !synced(),
    })
    if (resolved.shouldFireChange) {
      // The renderer renders a controlled parent's new value before the next key, as React's discrete event did.
      let written = false
      flush(() => {
        written = context.change('value', resolved.value, {
          reason,
          event,
          ...(direction && { details: { direction } }),
        })
      })
      // A vetoed change is not applied, so nothing commits a value never stored.
      if (!written) return { changed: false, canceled: true }
      pendingCommit = true
    }
    if (stale) sync()
    lastChanged = resolved.value
    return { changed: resolved.shouldFireChange, canceled: false }
  }

  function incrementValue(
    amount: number,
    direction: NumberFieldDirection,
    reason: string,
    event: Event | undefined,
    currentValue?: number | null,
  ) {
    const previous = currentValue == null ? valueRef : currentValue
    // An empty field is seeded with 0, clamped into the range: the seed is not a directional step.
    return setValue(
      getSteppedValue(previous, amount, direction),
      reason,
      event,
      typeof previous === 'number' ? direction : undefined,
    ).changed
  }

  const focusInput = () => focusInputAtEnd(input)

  /** A press syncs what was typed before it steps; synced text steps from the stored value. */
  function syncStepper(isIncrement: boolean, event: Event) {
    const manual = !synced()
    const shown = inputValueOf(state, options())
    release()
    if (!manual) {
      // A canceled step then commits the current value, not one left from an earlier change.
      lastChanged = valueRef
      return
    }
    const parsed = parseNumber(shown, options().locale, options().format)
    // No direction: the typed value is not snapped before the step itself.
    if (parsed !== null && !setValue(parsed, pressReason(isIncrement), event).canceled) {
      valueRef = parsed
    }
  }

  function stepperController(isIncrement: boolean, element: HTMLElement) {
    return new PressAndHoldController(() => ({
      disabled: stepperDisabledOf(isIncrement) || options().readOnly,
      element: input ?? element,
      tick: (triggerEvent) =>
        incrementValue(
          getStepAmount(triggerEvent as NumberFieldKeyState | undefined),
          isIncrement ? 1 : -1,
          pressReason(isIncrement),
          triggerEvent,
        ),
      // Every release commits; a hold that changed nothing commits the current value.
      onStop: (event) => commit(lastChanged ?? valueRef, pressReason(isIncrement), event),
    }))
  }

  /** The wheel's listener while the input is enabled, writable and `allowWheelScrub` is set. */
  function registerWheel(element: HTMLInputElement) {
    let stop: (() => void) | undefined
    let key: string | undefined
    const update = () => {
      const opts = options()
      const on = !isLocked() && opts.allowWheelScrub
      if (String(on) === key) return
      key = String(on)
      stop?.()
      stop = on
        ? registerNumberFieldWheel(element, () => ({
            step({ direction, event }) {
              release()
              // Each turn is a final change, committed at once unless it changed nothing.
              const changed = incrementValue(getStepAmount(event), direction, REASONS.wheel, event)
              if (changed) commit(lastChanged, REASONS.wheel, event)
              return changed
            },
          }))
        : undefined
    }
    update()
    return { update, stop: () => stop?.() }
  }

  // Each scrub area scrubs on its own; only the scrubbing one's cursor renders, so one is held.
  const scrubController = (el: HTMLElement, part: PartContext) =>
    new NumberFieldScrubController(() => {
      const props = (part.props ?? {}) as ScrubFlags
      return {
        scrubArea: el,
        cursor,
        input,
        direction: props.direction ?? 'horizontal',
        pixelSensitivity: props.pixelSensitivity ?? 2,
        teleportDistance: props.teleportDistance,
        disabled: isLocked(),
        setScrubbing(scrubbing) {
          flush(() => {
            set('scrubbing', scrubbing)
            set('scrubArea', scrubbing ? el : null)
          })
          // A press runs in the part's batch, which holds the render: the window's pointer is
          // followed now, before the next event.
          scrubAreas.get(el)?.update()
        },
        setRootScrubbing(scrubbing) {
          set('scrubbing', scrubbing)
          if (!scrubbing && state.scrubArea === el) set('scrubArea', null)
        },
        setTouchInput: (touch) => set('touchInput', touch),
        setPointerLockDenied: (denied) => set('pointerLockDenied', denied),
        focusInput,
        getStepAmount: (event) => getStepAmount(event),
        step(amount, direction, event) {
          release()
          incrementValue(amount, direction, REASONS.scrub, event)
        },
        commit: (event) => commit(lastChanged ?? valueRef, REASONS.scrub, event),
      }
    })

  const api: NumberFieldApi = {
    focusInput,
    syncText: sync,
    commit,
    attachRoot(_, part) {
      committed()
      return part.watchProps?.(committed) ?? NOOP
    },
    attachInput(el, part) {
      input = el
      const wheel = registerWheel(el)
      committed()
      let disabled = isDisabled(state, options())
      const update = () => {
        committed()
        wheel.update()
        // A focused input that becomes disabled gets no blur in every browser.
        if (disabled !== isDisabled(state, options())) {
          disabled = !disabled
          focusField(false)
          if (activeElement(ownerDocument(el)) === el) focusField(true)
        }
        // A paste puts the caret after the pasted text once the input shows it.
        if (pendingCaret != null) {
          const caret = pendingCaret
          pendingCaret = null
          el.setSelectionRange(caret, caret)
        }
      }
      const stop = part.watchProps?.(update)
      return () => {
        stop?.()
        wheel.stop()
        focusField(false)
        if (input === el) input = null
      }
    },
    attachStepper(el, part, isIncrement) {
      const controller = stepperController(isIncrement, el)
      steppers.set(isIncrement, controller)
      let disabled: boolean | undefined
      const update = () => {
        committed()
        const next = stepperDisabledOf(isIncrement) || options().readOnly
        if (next !== disabled) controller.syncDisabled((disabled = next))
      }
      update()
      const stop = part.watchProps?.(update)
      return () => {
        stop?.()
        controller.dispose()
        if (steppers.get(isIncrement) === controller) steppers.delete(isIncrement)
      }
    },
    attachScrubArea(el, part) {
      const scrub = scrubController(el, part)
      let stopTouch: (() => void) | undefined
      let stopGlobal: (() => void) | undefined
      let key: string | undefined
      // The page does not scroll under a touch that starts a scrub; the window's pointer is
      // followed while scrubbing.
      const update = () => {
        const locked = isLocked()
        if (locked) scrub.dispose()
        const props = (part.props ?? {}) as ScrubFlags
        if (!stopTouch === !locked) {
          stopTouch?.()
          stopTouch = locked ? undefined : registerScrubAreaTouchPrevent(el)
        }
        const next =
          state.scrubbing && state.scrubArea === el
            ? `${locked} ${props.direction} ${props.pixelSensitivity}`
            : undefined
        if (next === key) return
        key = next
        stopGlobal?.()
        stopGlobal = next === undefined ? undefined : scrub.registerGlobalListeners()
      }
      const area = { scrub, update }
      scrubAreas.set(el, area)
      const stopOptions = instance.watch((tracker) => {
        const view = instance.view(tracker)
        const current = view.options as NumberFieldOptions
        void [isDisabled(view.state as unknown as NumberFieldView, current), current.readOnly]
        update()
      })
      const stop = part.watchProps?.(update)
      return () => {
        stopOptions()
        stop?.()
        stopTouch?.()
        stopGlobal?.()
        // Unmounted mid-scrub: the lock is released and the root stops scrubbing, with no commit.
        scrub.dispose()
        if (scrubAreas.get(el) === area) scrubAreas.delete(el)
      }
    },
    attachCursor(el) {
      cursor = el
      if (state.scrubArea) scrubAreas.get(state.scrubArea)?.scrub.cursorMounted()
      return () => {
        if (cursor === el) cursor = null
      }
    },
    inputFocus(event) {
      // A read-only input is still focusable; only the value-changing handlers check it.
      if (event.defaultPrevented || isDisabled(state, options())) return
      focusField(true)
    },
    inputBlur(event) {
      const opts = options()
      if (event.defaultPrevented || isDisabled(state, opts)) return
      const scope = field()
      scope?.setTouched(true)
      focusField(false)
      if (opts.readOnly) return
      const validateOnBlur = scope?.validationMode === 'onBlur'
      const hadManualInput = !synced()
      const hadPendingProgrammaticChange = pendingCommit
      const shown = inputValueOf(state, opts)
      const value = rendered
      const action = getNumberFieldBlurAction({
        inputValue: shown,
        value,
        hadManualInput,
        hadPendingProgrammaticChange,
        locale: opts.locale,
        format: opts.format,
      })
      release()
      // Unparseable text stays for the user to fix.
      if (action.type === 'ignore') return
      if (action.type === 'clear') {
        if (setValue(null, REASONS.inputClear, event).canceled) return
        sync()
        if (validateOnBlur) scope?.validation.commit(null)
        // An untouched empty field commits nothing: nothing was cleared and nothing is pending.
        if (hadManualInput || hadPendingProgrammaticChange || value !== null) {
          commit(null, REASONS.inputClear, event)
        }
        return
      }
      let stored = action.value
      if (action.shouldUpdateValue) {
        fieldApi().holdFieldChange(true)
        if (setValue(action.value, REASONS.inputBlur, event).canceled) {
          fieldApi().holdFieldChange(false)
          return
        }
        stored = lastChanged
        // Normalized back to the stored value, no change validation runs to release the hold.
        if (stored === value) fieldApi().holdFieldChange(false)
      }
      if (validateOnBlur) scope?.validation.commit(stored)
      if (action.shouldCommit) commit(stored, REASONS.inputBlur, event)
      show(formatNumberFieldValue(stored, opts.locale, opts.format))
    },
    inputChange(event, el) {
      const opts = options()
      const text = el.value
      // An `input` and its `change` are one edit: the text the input shows is no change.
      if (event.defaultPrevented || text === inputValueOf(state, opts)) return
      const action = getNumberFieldChangeAction(text, allowedKeysOf(opts), opts.locale, opts.format)
      // A rejected change leaves the shown text in place: it is not a manual edit.
      if (action.type === 'reject') return
      instance.batch(() => {
        stale = false
        set('typed', text)
        setDraftValidity(action.type === 'text' && action.value === null)
        if (action.type === 'clear') setValue(null, REASONS.inputClear, event)
        else if (action.value !== null) setValue(action.value, REASONS.inputChange, event)
      })
    },
    inputKeyDown(event, el) {
      const opts = options()
      if (event.defaultPrevented || opts.readOnly || isDisabled(state, opts)) return
      // Navigation and allowed keys change nothing, so only the value-changing keys sync the text.
      const hadManualInput = !synced()
      const shown = inputValueOf(state, opts)
      const action = getNumberFieldKeyDownAction({
        key: event.key,
        // `isComposing` is unreliable in Safari: https://bugs.webkit.org/show_bug.cgi?id=165004
        isComposition: event.keyCode === 229,
        altKey: event.altKey,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        inputValue: shown,
        selectionStart: el.selectionStart,
        selectionEnd: el.selectionEnd,
        allowedKeys: allowedKeysOf(opts),
        locale: opts.locale,
        format: opts.format,
        min: opts.min,
        max: opts.max,
      })
      if (action.type === 'ignore') return
      // Unsaved typing is stepped from; synced text is not parsed, which would lose precision.
      const currentValue = hadManualInput ? parseNumber(shown, opts.locale, opts.format) : null
      const amount = getStepAmount(event)
      // No text is inserted and the caret does not move.
      event.preventDefault()
      event.stopPropagation()
      let changed = false
      if (action.type === 'step') {
        release()
        if (!hadManualInput) lastChanged = valueRef
        changed = incrementValue(amount, action.direction, REASONS.keyboard, event, currentValue)
      } else if (action.type === 'boundary') {
        release()
        changed = setValue(action.value, REASONS.keyboard, event).changed
      }
      // Only an applied change commits, with the stored (clamped, snapped) value.
      if (changed) commit(lastChanged, REASONS.keyboard, event)
    },
    inputPaste(event, el) {
      const opts = options()
      if (event.defaultPrevented || opts.readOnly || isDisabled(state, opts)) return
      let pasted = ''
      try {
        pasted = event.clipboardData?.getData('text/plain') ?? ''
      } catch {
        if (process.env.NODE_ENV !== 'production') {
          warn(
            '<NumberField.Input> could not read clipboard text during paste handling.',
            opts.renderer?.ownerStack?.() || '',
          )
        }
        return
      }
      // The paste is applied here, at the caret, with no `input` event.
      event.preventDefault()
      const result = getNumberFieldPasteResult(
        inputValueOf(state, opts),
        el.selectionStart!,
        el.selectionEnd!,
        pasted,
        opts.locale,
        opts.format,
      )
      if (result === null) return
      pendingCaret = result.caret
      instance.batch(() => {
        stale = false
        setDraftValidity(false)
        set('typed', result.text)
        setValue(result.value, REASONS.inputPaste, event)
      })
    },
    hiddenInputChange(event, el) {
      if (event.defaultPrevented || isLocked()) return
      const next = el.valueAsNumber
      const parsed = Number.isNaN(next) ? null : next
      setValue(parsed, REASONS.none, event)
      const scope = field()
      fieldApi()
        .fieldForm()
        ?.clearErrors(scope?.name ?? options().name)
      // The stored (clamped) value is the one validated, even when the change was canceled.
      scope?.validation.change(lastChanged ?? parsed)
    },
    stepperPointerDown(event, isIncrement) {
      if (event.defaultPrevented || options().readOnly || event.button) return
      if (stepperDisabledOf(isIncrement)) return
      syncStepper(isIncrement, event)
      // The result of this hold: a no-op or canceled first tick commits the current value.
      lastChanged = null
      // The input keeps the focus for the keyboard.
      if (!isTouchLikePointerType(event.pointerType)) focusInput()
      steppers.get(isIncrement)?.pointerDown(event)
    },
    stepperClick(event, isIncrement) {
      if (event.defaultPrevented || stepperDisabledOf(isIncrement) || options().readOnly) return
      if (steppers.get(isIncrement)?.shouldSkipClick(event)) return
      syncStepper(isIncrement, event)
      const previous = valueRef
      const reason = pressReason(isIncrement)
      incrementValue(getStepAmount(event), isIncrement ? 1 : -1, reason, event)
      const stored = lastChanged ?? valueRef
      if (stored !== previous) commit(stored, reason, event)
    },
    stepperEvent(event, isIncrement) {
      const controller = steppers.get(isIncrement)
      const pointer = event as PointerEvent
      if (event.type === 'pointerup') controller?.pointerUp(pointer)
      else if (event.type === 'pointermove') controller?.pointerMove(pointer)
      else if (event.type === 'mouseenter') controller?.mouseEnter(event)
      else if (event.type === 'mouseleave') controller?.mouseLeave()
      else if (event.type === 'mouseup') controller?.mouseUp()
      else if (event.type === 'touchstart') controller?.touchStart()
      else if (event.type === 'touchend') controller?.touchEnd()
    },
    scrubPointerDown(event, el) {
      void scrubAreas.get(el)?.scrub.pointerDown({
        defaultPrevented: event.defaultPrevented,
        button: event.button,
        pointerType: event.pointerType,
        nativeEvent: event,
        preventDefault: () => event.preventDefault(),
      })
    },
    scrubClickCapture: (el) => scrubAreas.get(el)?.scrub.clickCapture(),
  }
  return {
    api,
    destroy() {
      for (const controller of steppers.values()) controller.dispose()
      steppers.clear()
      for (const area of scrubAreas.values()) area.scrub.dispose()
      scrubAreas.clear()
    },
  }
}

// An instance destroyed and kept again in the same task (React's StrictMode) keeps its runtime.
const runtimes = new WeakMap<AnyInstance, NumberFieldRuntime>()
function releaseRuntime(instance: AnyInstance, runtime: NumberFieldRuntime) {
  queueMicrotask(() => {
    if (runtimes.get(instance) !== runtime) return
    if (instance.destroyed) {
      runtimes.delete(instance)
      runtime.destroy()
    } else {
      instance.own(() => releaseRuntime(instance, runtime))
    }
  })
}

const SELECT_NONE = '-webkit-user-select:none;user-select:none'
const STEPPER_EVENTS = [
  'pointerup',
  'pointermove',
  'mouseenter',
  'mouseleave',
  'mouseup',
  'touchstart',
  'touchend',
] as const

type ApiContext = PartContext<NumberFieldView, NumberFieldOptions, NumberFieldApi>

function stepperSlot(isIncrement: boolean) {
  const disabled = stepperDisabled(isIncrement)
  const forward = (event: Event, { api }: ApiContext) => api.stepperEvent(event, isIncrement)
  const on: Record<string, typeof forward> = {}
  for (const type of STEPPER_EVENTS) on[type] = forward
  return {
    props: stepperProps,
    attrs: {
      ...styleHooks,
      'data-disabled': (state: NumberFieldView, options: NumberFieldOptions, props: StepperFlags) =>
        present(disabled(state, options, props)),
      tabindex: '-1',
      disabled: (state: NumberFieldView, options: NumberFieldOptions, props: StepperFlags) =>
        present(disabled(state, options, props)),
      'aria-label': isIncrement ? 'Increase' : 'Decrease',
      'aria-controls': (state: NumberFieldView) => state.field.controlId,
      style: SELECT_NONE,
    },
    on: {
      ...on,
      pointerdown: (event: PointerEvent, { api }: ApiContext) =>
        api.stepperPointerDown(event, isIncrement),
    },
    press: ({ api }: ApiContext, event: Event) =>
      api.stepperClick(event as MouseEvent, isIncrement),
    bind: (el: Element, part: ApiContext) =>
      part.api.attachStepper(el as HTMLElement, part, isIncrement),
    state: (state: NumberFieldView, options: NumberFieldOptions, props: StepperFlags) => ({
      ...partState(state, options),
      disabled: disabled(state, options, props),
    }),
  }
}

/**
 * NumberField as a primitive (01 · The primitive): a root, a group, the input (`control`, the
 * Field's control), the increment and decrement buttons, a scrub area and its virtual cursor, and
 * the hidden `type="number"` input (`input`, `hiddenInput`'s slot) a form submits. The input shows
 * the formatted value, or what the user typed until it is committed. The handlers are the
 * runtime's; the cursor has no `present`: a renderer shows it while
 * `isNumberFieldScrubCursorShown(instance.state, area)` for its scrub area, in a portal to the
 * body.
 */
export const numberFieldPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'number-field',
  options: numberFieldOptions,
  uses: [
    /* @__PURE__ */ fieldControl({
      slot: 'control',
      input: 'input',
      parts: ['root', 'group', 'increment', 'decrement', 'scrubArea', 'scrubAreaCursor'],
      value: (state: NumberFieldView) => state.value,
      labelable: () => 'control',
      ariaLabelWins: false,
      focusParts: true,
      filled: (value) => value !== null,
      defaultControlId: (id) => id,
    }),
    /* @__PURE__ */ hiddenInput({
      type: 'number',
      control: 'control',
      name: (state: NumberFieldView, options: NumberFieldOptions) =>
        state.field.name ?? options.name,
      // The number itself, as upstream passed it: React warns on a NaN value.
      value: (state: NumberFieldView) => (state.value ?? '') as string,
      focus: (control) => focusInputAtEnd(control as HTMLInputElement),
    }),
    /* @__PURE__ */ pressable({
      slot: 'increment',
      disabled: (state: NumberFieldView, options: NumberFieldOptions, props: StepperFlags) =>
        stepperDisabled(true)(state, options, props) || options.readOnly,
      native: (_: NumberFieldOptions, props: StepperFlags) => props.nativeButton ?? true,
      focusableWhenDisabled: () => true,
    }),
    /* @__PURE__ */ pressable({
      slot: 'decrement',
      disabled: (state: NumberFieldView, options: NumberFieldOptions, props: StepperFlags) =>
        stepperDisabled(false)(state, options, props) || options.readOnly,
      native: (_: NumberFieldOptions, props: StepperFlags) => props.nativeButton ?? true,
      focusableWhenDisabled: () => true,
    }),
  ],
  state: numberFieldState,
  client: () => ({ ios: platform.os.ios }),
  api: (context): NumberFieldApi => {
    const { instance } = context
    let runtime = runtimes.get(instance)
    if (!runtime) runtimes.set(instance, (runtime = createNumberFieldRuntime(context as never)))
    const kept = runtime
    context.own(() => releaseRuntime(instance, kept))
    return runtime.api
  },
  slots: (slot) => ({
    root: slot({
      attrs: styleHooks,
      bind: (el, part) => part.api.attachRoot(el, part),
      state: partState,
    }),
    group: slot({ attrs: { role: 'group', ...styleHooks }, state: partState }),
    control: slot({
      attrs: {
        required: (_, options) => present(options.required),
        disabled: (state, options) => present(isDisabled(state, options)),
        readonly: (_, options) => present(options.readOnly),
        inputmode: (state, options) =>
          getNumberFieldInputMode(state.ios, rangeOf(options).minWithDefault),
        type: 'text',
        autocomplete: 'off',
        // Named as React spells them: an HTML attribute name is case-insensitive.
        autoCorrect: 'off',
        spellCheck: 'false',
        'aria-roledescription': 'Number field',
        value: (state, options) => inputValueOf(state, options),
        ...styleHooks,
      },
      on: {
        focus: (event, { api }) => api.inputFocus(event),
        blur: (event, { api }) => api.inputBlur(event),
        input: (event, { api, el }) => api.inputChange(event, el as HTMLInputElement),
        change: (event, { api, el }) => api.inputChange(event, el as HTMLInputElement),
        keydown: (event, { api, el }) => api.inputKeyDown(event, el as HTMLInputElement),
        paste: (event, { api, el }) => api.inputPaste(event, el as HTMLInputElement),
      },
      bind: (el, part) => part.api.attachInput(el as HTMLInputElement, part),
      state: partState,
    }),
    increment: slot(stepperSlot(true) as never) as ReturnType<typeof stepperSlot>,
    decrement: slot(stepperSlot(false) as never) as ReturnType<typeof stepperSlot>,
    scrubArea: slot({
      props: scrubAreaProps,
      attrs: {
        role: 'presentation',
        style: `touch-action:none;${SELECT_NONE}`,
        ...styleHooks,
      },
      on: {
        pointerdown: (event, { api, el }) => api.scrubPointerDown(event, el),
      },
      bind: (el, part) => {
        // The browser's click reached the scrub area, so none is synthesized after the scrub.
        const capture = () => part.api.scrubClickCapture(el)
        el.addEventListener('click', capture, true)
        const detach = part.api.attachScrubArea(el as HTMLElement, part)
        return () => {
          el.removeEventListener('click', capture, true)
          detach()
        }
      },
      state: partState,
    }),
    scrubAreaCursor: slot({
      attrs: {
        role: 'presentation',
        style: 'position:fixed;top:0;left:0;pointer-events:none',
        ...styleHooks,
      },
      bind: (el, part) => part.api.attachCursor(el as HTMLElement),
      state: partState,
    }),
    input: slot({
      attrs: {
        form: (_, options) => options.form,
        min: (_, options) => (options.min === undefined ? undefined : String(options.min)),
        max: (_, options) => (options.max === undefined ? undefined : String(options.max)),
        // `stepMismatch` needs an explicit `min`: https://github.com/react/react/issues/12334
        step: (_, options) => String(options.step),
        disabled: (state, options) => present(isDisabled(state, options)),
        readonly: (_, options) => present(options.readOnly),
        required: (_, options) => present(options.required),
      },
      on: {
        change: (event, { api, el }) => api.hiddenInputChange(event, el as HTMLInputElement),
      },
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`); the hidden input is the renderer's. */
export const numberFieldTags = {
  root: 'div',
  group: 'div',
  control: 'input',
  increment: 'button',
  decrement: 'button',
  scrubArea: 'span',
  scrubAreaCursor: 'span',
} as const

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const numberFieldDocs = {
  component: 'NumberField',
  source: 'packages/ui-dom/src/number-field.ts',
  parts: {
    Decrement: {
      slot: 'decrement',
      export: 'NumberFieldDecrement',
      description:
        'A stepper button that decreases the field value when clicked.\nRenders a `<button>` element.',
      attributes: {
        'data-scrubbing': 'Present while scrubbing.',
        'data-pending': 'Present while a `valueCommittedAction` run is pending or waiting.',
        'data-disabled': 'Present when the number field is disabled.',
        'data-readonly': 'Present when the number field is readonly.',
        'data-required': 'Present when the number field is required.',
        'data-valid':
          'Present when the number field is in a valid state (when wrapped in Field.Root).',
        'data-invalid':
          'Present when the number field is in an invalid state (when wrapped in Field.Root).',
        'data-touched':
          'Present when the number field has been touched (when wrapped in Field.Root).',
        'data-dirty':
          "Present when the number field's value has changed (when wrapped in Field.Root).",
        'data-filled': 'Present when the number field is filled (when wrapped in Field.Root).',
        'data-focused': 'Present when the number field is focused (when wrapped in Field.Root).',
      },
      accepted: ['disabled'],
      props: {
        nativeButton: {
          description:
            'Whether the component renders a native `<button>` element when replacing it\nvia the `render` prop.\nSet to `false` if the rendered element is not a button (for example, `<div>`).',
        },
      },
      omit: ['disabled'],
    },
    Group: {
      slot: 'group',
      export: 'NumberFieldGroup',
      description:
        'Groups the input with the increment and decrement buttons.\nRenders a `<div>` element.',
      attributes: {
        'data-scrubbing': 'Present while scrubbing.',
        'data-pending': 'Present while a `valueCommittedAction` run is pending or waiting.',
        'data-disabled': 'Present when the number field is disabled.',
        'data-readonly': 'Present when the number field is readonly.',
        'data-required': 'Present when the number field is required.',
        'data-valid':
          'Present when the number field is in a valid state (when wrapped in Field.Root).',
        'data-invalid':
          'Present when the number field is in an invalid state (when wrapped in Field.Root).',
        'data-touched':
          'Present when the number field has been touched (when wrapped in Field.Root).',
        'data-dirty':
          "Present when the number field's value has changed (when wrapped in Field.Root).",
        'data-filled': 'Present when the number field is filled (when wrapped in Field.Root).',
        'data-focused': 'Present when the number field is focused (when wrapped in Field.Root).',
      },
    },
    Increment: {
      slot: 'increment',
      export: 'NumberFieldIncrement',
      description:
        'A stepper button that increases the field value when clicked.\nRenders a `<button>` element.',
      attributes: {
        'data-scrubbing': 'Present while scrubbing.',
        'data-pending': 'Present while a `valueCommittedAction` run is pending or waiting.',
        'data-disabled': 'Present when the number field is disabled.',
        'data-readonly': 'Present when the number field is readonly.',
        'data-required': 'Present when the number field is required.',
        'data-valid':
          'Present when the number field is in a valid state (when wrapped in Field.Root).',
        'data-invalid':
          'Present when the number field is in an invalid state (when wrapped in Field.Root).',
        'data-touched':
          'Present when the number field has been touched (when wrapped in Field.Root).',
        'data-dirty':
          "Present when the number field's value has changed (when wrapped in Field.Root).",
        'data-filled': 'Present when the number field is filled (when wrapped in Field.Root).',
        'data-focused': 'Present when the number field is focused (when wrapped in Field.Root).',
      },
      accepted: ['disabled'],
      props: {
        nativeButton: {
          description:
            'Whether the component renders a native `<button>` element when replacing it\nvia the `render` prop.\nSet to `false` if the rendered element is not a button (for example, `<div>`).',
        },
      },
      omit: ['disabled'],
    },
    Input: {
      slot: 'input',
      export: 'NumberFieldInput',
      description: 'The native input control in the number field.\nRenders an `<input>` element.',
      attributes: {
        'data-scrubbing': 'Present while scrubbing.',
        'data-pending': 'Present while a `valueCommittedAction` run is pending or waiting.',
        'data-disabled': 'Present when the number field is disabled.',
        'data-readonly': 'Present when the number field is readonly.',
        'data-required': 'Present when the number field is required.',
        'data-valid':
          'Present when the number field is in a valid state (when wrapped in Field.Root).',
        'data-invalid':
          'Present when the number field is in an invalid state (when wrapped in Field.Root).',
        'data-touched':
          'Present when the number field has been touched (when wrapped in Field.Root).',
        'data-dirty':
          "Present when the number field's value has changed (when wrapped in Field.Root).",
        'data-filled': 'Present when the number field is filled (when wrapped in Field.Root).',
        'data-focused': 'Present when the number field is focused (when wrapped in Field.Root).',
      },
      helper: [
        'data-scrubbing',
        'data-pending',
        'data-disabled',
        'data-readonly',
        'data-required',
        'data-valid',
        'data-invalid',
        'data-touched',
        'data-dirty',
        'data-filled',
        'data-focused',
      ],
      props: {
        'aria-roledescription': {
          type: 'string',
          default: "'Number field'",
          required: false,
          description:
            "A user-friendly description of the input's role for assistive tech. This is a role\ndescription, not an accessible name — use `Field.Label` or `aria-label` to name the control.",
        },
        render: {
          type: 'React.ReactElement<unknown, string | React.JSXElementConstructor<any>> | ComponentRenderFn<React.DetailedHTMLProps<React.InputHTMLAttributes<HTMLInputElement>, HTMLInputElement>, NumberFieldInputState>',
        },
      },
    },
    Root: {
      slot: 'root',
      export: 'NumberFieldRoot',
      description:
        'Groups all parts of the number field and manages its state.\nRenders a `<div>` element.',
      options: true,
      attributes: {
        'data-scrubbing': 'Present while scrubbing.',
        'data-pending': 'Present while a `valueCommittedAction` run is pending or waiting.',
        'data-disabled': 'Present when the number field is disabled.',
        'data-readonly': 'Present when the number field is readonly.',
        'data-required': 'Present when the number field is required.',
        'data-valid':
          'Present when the number field is in a valid state (when wrapped in Field.Root).',
        'data-invalid':
          'Present when the number field is in an invalid state (when wrapped in Field.Root).',
        'data-touched':
          'Present when the number field has been touched (when wrapped in Field.Root).',
        'data-dirty':
          "Present when the number field's value has changed (when wrapped in Field.Root).",
        'data-filled': 'Present when the number field is filled (when wrapped in Field.Root).',
        'data-focused': 'Present when the number field is focused (when wrapped in Field.Root).',
      },
      props: {
        defaultValue: {
          type: 'number',
          default: null,
          description:
            "The uncontrolled value of the field when it's initially rendered.\n\nTo render a controlled number field, use the `value` prop instead.",
        },
        value: {
          type: 'number | null',
        },
        onValueChange: {
          type: '((value: number | null, eventDetails: NumberFieldRootChangeEventDetails) => void)',
          description:
            "Callback fired when the number value changes.\n\nThe `eventDetails.reason` indicates what triggered the change:\n- `'input-change'` for parseable typing or programmatic text updates\n- `'input-clear'` when the field becomes empty\n- `'input-blur'` when formatting (and clamping, if enabled) occurs on blur\n- `'input-paste'` for paste interactions\n- `'keyboard'` for arrow-key/Home/End stepping (typing digits uses `'input-change'`/`'input-clear'`)\n- `'increment-press'` / `'decrement-press'` for button presses on the increment and decrement controls\n- `'wheel'` for wheel-based scrubbing\n- `'scrub'` for scrub area drags",
        },
        onValueCommitted: {
          type: '((value: number | null, eventDetails: NumberFieldRootCommitEventDetails) => void)',
          description:
            'Callback function that is fired when the value is committed.\nIt runs later than `onValueChange`, when:\n- The input is blurred after typing a value.\n- The pointer is released after scrubbing or pressing the increment/decrement buttons.\n\nIt runs simultaneously with `onValueChange` when interacting with the keyboard or the\nmouse wheel.\n\n**Warning**: This is a generic event not a change event.',
        },
        allowOutOfRange: {
          description:
            'When true, direct text entry may be outside the `min`/`max` range without clamping,\nso native range underflow/overflow validation can occur.\nStep-based interactions (keyboard arrows, buttons, wheel, scrub) still clamp.',
        },
        form: {
          description:
            'Identifies the form that owns the hidden input.\nUseful when the number field is rendered outside the form.',
        },
        locale: {
          type: 'Intl.LocalesArgument',
          description: "The locale of the input element.\nDefaults to the user's runtime locale.",
        },
        step: {
          type: 'number | "any"',
          description:
            'Amount to increment and decrement with the buttons and arrow keys, or to scrub with pointer movement in the scrub area.\nTo always enable step validation on form submission, specify the `min` prop explicitly in conjunction with this prop.\nSpecify `step="any"` to always disable step validation; interactive stepping then uses a base amount of `1`, while the alt and shift keys still step by `smallStep` and `largeStep`.',
        },
        smallStep: {
          description:
            'The small step value of the input element when incrementing while the alt key is held.\nSnaps to multiples of this value when `snapOnStep` is enabled.',
        },
        largeStep: {
          description:
            'The large step value of the input element when incrementing while the shift key is held.\nSnaps to multiples of this value when `snapOnStep` is enabled.',
        },
        allowWheelScrub: {
          description:
            'Whether to allow the user to scrub the input value with the mouse wheel while focused and\nhovering over the input.',
        },
        format: {
          type: 'Intl.NumberFormatOptions',
        },
        inputRef: {
          type: 'React.Ref<HTMLInputElement>',
          default: null,
          required: false,
          description: 'A ref to access the hidden input element.',
        },
      },
    },
    ScrubArea: {
      slot: 'scrubArea',
      export: 'NumberFieldScrubArea',
      description:
        'An interactive area where the user can click and drag to change the field value.\nRenders a `<span>` element.',
      attributes: {
        'data-scrubbing': 'Present while scrubbing.',
        'data-pending': 'Present while a `valueCommittedAction` run is pending or waiting.',
        'data-disabled': 'Present when the number field is disabled.',
        'data-readonly': 'Present when the number field is readonly.',
        'data-required': 'Present when the number field is required.',
        'data-valid':
          'Present when the number field is in a valid state (when wrapped in Field.Root).',
        'data-invalid':
          'Present when the number field is in an invalid state (when wrapped in Field.Root).',
        'data-touched':
          'Present when the number field has been touched (when wrapped in Field.Root).',
        'data-dirty':
          "Present when the number field's value has changed (when wrapped in Field.Root).",
        'data-filled': 'Present when the number field is filled (when wrapped in Field.Root).',
        'data-focused': 'Present when the number field is focused (when wrapped in Field.Root).',
      },
      props: {
        pixelSensitivity: {
          description:
            'Determines how many pixels the cursor must move before the value changes.\nA higher value will make scrubbing less sensitive.',
        },
        teleportDistance: {
          description:
            'If specified, determines the distance that the cursor may move from the center\nof the scrub area before it will loop back around.',
        },
      },
    },
    ScrubAreaCursor: {
      slot: 'scrubAreaCursor',
      export: 'NumberFieldScrubAreaCursor',
      description:
        'A custom element to display instead of the native cursor while using the scrub area.\nRenders a `<span>` element.\n\nThis component uses the [Pointer Lock API](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_Lock_API), which may prompt the browser to display a related notification. It is disabled\nin Safari to avoid a layout shift that this notification causes there.',
      attributes: {
        'data-scrubbing': 'Present while scrubbing.',
        'data-pending': 'Present while a `valueCommittedAction` run is pending or waiting.',
        'data-disabled': 'Present when the number field is disabled.',
        'data-readonly': 'Present when the number field is readonly.',
        'data-required': 'Present when the number field is required.',
        'data-valid':
          'Present when the number field is in a valid state (when wrapped in Field.Root).',
        'data-invalid':
          'Present when the number field is in an invalid state (when wrapped in Field.Root).',
        'data-touched':
          'Present when the number field has been touched (when wrapped in Field.Root).',
        'data-dirty':
          "Present when the number field's value has changed (when wrapped in Field.Root).",
        'data-filled': 'Present when the number field is filled (when wrapped in Field.Root).',
        'data-focused': 'Present when the number field is focused (when wrapped in Field.Root).',
      },
    },
  },
}

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const numberFieldSamples = {
  value: [null, 5, 10],
  defaultValue: [undefined, 0],
  max: [undefined, 10],
  format: [undefined, { style: 'percent' }],
}

export const numberFieldTree: PartTree = {
  component: 'NumberField',
  root: {
    part: 'Field.Root',
    when: 'field',
    children: [
      { part: 'Field.Label', children: ['Amount'] },
      {
        part: 'Root',
        keep: true,
        options: true,
        children: [
          { part: 'ScrubArea', children: [{ part: 'ScrubAreaCursor' }] },
          {
            part: 'Group',
            children: [{ part: 'Decrement' }, { part: 'Input' }, { part: 'Increment' }],
          },
        ],
      },
      { part: 'Field.Description', children: ['In euros'] },
    ],
  },
}
