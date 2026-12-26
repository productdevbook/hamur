import { isHTMLElement } from '@floating-ui/utils/dom'
import { ownerDocument } from '@hamur/ui-utils/owner'
import { activeElement, closest, contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { visuallyHidden } from '@hamur/ui-utils/visuallyHidden'
import { warn } from '@hamur/ui-utils/warn'
import {
  ANGLE_SLIDER_LABEL_WARNING,
  REASONS,
  SLIDER_COMPOSITE_KEYS,
  SLIDER_KEYS,
  createFieldFocusTracker,
  createGenericEventDetails,
  getAnglePositions,
  getAngleSliderAriaValueText,
  getAngleSliderIndicatorStyle,
  getAngleSliderKeyDownValue,
  getAngleSliderMarkerState,
  getAngleSliderMarkerStyle,
  getAngleSliderRootStyle,
  getAngleSliderThumbStyle,
  getAngleSliderValueAtPointer,
  getColorWheelValueAtPointer,
  getRangeLocale,
  normalizeAngle,
  snapAngle,
  styleToString,
} from '@hamur/ui-core'
import { defineOptions, definePrimitive, fieldControl, opt } from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  AttrNames,
  FieldState,
  PartContext,
  ResolvedOptions,
  PartTree,
} from '@hamur/ui-core/primitive/index'
import {
  ColorPointerController,
  focusColorInput,
  getColorSurfaceStyle,
  getColorWheelCenter,
  toColorPointerDownEvent,
} from './colorPicker'
import { Timeout } from './popups/timeout'
import { matchesFocusVisible } from './popups/element'
import { ownLabelId, resolveOwnLabel } from './own-label'
import { getSingleThumbInput, restoreFocusVisible } from './slider'

/**
 * The angle between a press on the AngleSlider's Thumb and the value, from the Control's centre.
 * Store it on the Thumb's `pointerdown` (before the Control's handler) and pass it as
 * `angleOffset` while the session lasts, so the thumb does not jump; `0` without a Control.
 */
export function getAngleSliderThumbOffset(
  event: { clientX: number; clientY: number },
  control: HTMLElement | null,
  value: number,
) {
  if (!control) {
    return 0
  }
  const angle = getColorWheelValueAtPointer({
    center: getColorWheelCenter(control.getBoundingClientRect()),
    finger: { x: event.clientX, y: event.clientY },
  })
  return angle - value
}

export type AngleSliderChangeReason =
  | typeof REASONS.inputChange
  | typeof REASONS.trackPress
  | typeof REASONS.drag
  | typeof REASONS.keyboard
  | typeof REASONS.none

/** What `onValueCommitted` receives besides the value. */
export interface AngleSliderCommitDetails {
  reason: AngleSliderChangeReason
  event: Event
}
const angleSliderOptions = /* @__PURE__ */ defineOptions({
  value: /* @__PURE__ */ opt.value<number>({
    controlled: true,
    default: 0,
    reasons: [
      REASONS.inputChange,
      REASONS.trackPress,
      REASONS.drag,
      REASONS.keyboard,
      REASONS.none,
    ],
    doc: 'The value in degrees, 0 at the top and clockwise.',
  }),
  onValueCommitted: /* @__PURE__ */ opt.callback<
    (value: number, details: AngleSliderCommitDetails) => void
  >({ doc: 'Callback fired when a change is committed: on release, per key, per input change.' }),
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the slider should ignore user interaction.',
  }),
  format: /* @__PURE__ */ opt.value<Intl.NumberFormatOptions | undefined>({
    doc: 'Options to format the value.',
  }),
  locale: /* @__PURE__ */ opt.value<Intl.LocalesArgument | undefined>({
    doc: 'The locale used by `Intl.NumberFormat` when formatting the value.',
  }),
  name: /* @__PURE__ */ opt.string({ doc: 'Identifies the field when a form is submitted.' }),
  form: /* @__PURE__ */ opt.string({ doc: 'Identifies the form that owns the slider input.' }),
  step: /* @__PURE__ */ opt.number({
    default: 1,
    doc: 'The degrees between positions.',
  }),
  largeStep: /* @__PURE__ */ opt.number({
    default: 15,
    doc: 'The degrees moved by Page Up/Page Down and Shift + an arrow key.',
  }),
  id: /* @__PURE__ */ opt.id({ doc: 'The id of the root element.' }),
})

export type AngleSliderOptions = ResolvedOptions<typeof angleSliderOptions>

export interface AngleSliderView {
  readonly value: number | undefined
  readonly field: FieldState
  readonly dragging: boolean
  readonly hydrated: boolean
  /** The id of the mounted `AngleSlider.Label`, linked once it mounted. */
  readonly labelId: string | undefined
  /** The input the Field registers as its control. */
  readonly controlElement: HTMLElement | undefined
}

export interface AngleSliderInputProps {
  'aria-label'?: string | undefined
  'aria-labelledby'?: string | undefined
  'aria-describedby'?: string | undefined
  'aria-valuetext'?: string | undefined
  getAriaValueText?: ((formattedValue: string, value: number) => string) | null | undefined
}

/** The value in degrees: normalised into one turn and to the nearest position. */
export const getAngleSliderValue = (state: AngleSliderView, options: AngleSliderOptions) =>
  snapAngle(state.value ?? 0, options.step)

const isDisabled = (state: AngleSliderView, options: AngleSliderOptions) =>
  Boolean(options.disabled || state.field.disabled)
const flag = (on: unknown) => (on ? '' : undefined)

const shared = {
  'data-disabled': (state: AngleSliderView, options: AngleSliderOptions) =>
    flag(isDisabled(state, options)),
  'data-dragging': (state: AngleSliderView) => flag(state.dragging),
}

/** The state every part's `render`, `className` and `style` receive. */
const partState = (state: AngleSliderView, options: AngleSliderOptions) => ({
  value: getAngleSliderValue(state, options),
  dragging: state.dragging,
  disabled: isDisabled(state, options),
})

const markerValueOf = (props: { value?: number | undefined }) => normalizeAngle(props.value ?? 0)

/**
 * The input's `aria-labelledby`: the Thumb's own, else, while the Thumb has no `aria-label`, the
 * root's (the Field's label or the root's `aria-labelledby`, which the Field link registers,
 * before the `AngleSlider.Label`, which names it on the server too).
 */
const inputLabelledBy = {
  '~names': ['aria-labelledby'],
  compute: () => ({}),
  '~eval': (
    out: Record<string, string | undefined>,
    name: string,
    _entry: object,
    owner: {
      ids?: { resolve(target: string, key: unknown, tracker: unknown): string | undefined }
    },
    state: AngleSliderView,
    options: AngleSliderOptions,
    props: AngleSliderInputProps,
    tracker: unknown,
  ) => {
    out[name] =
      props['aria-labelledby'] ??
      (props['aria-label'] == null
        ? (owner.ids?.resolve('fieldLabel', undefined, tracker) ??
          resolveOwnLabel(owner, state, options))
        : undefined)
  },
} as unknown as AttrNames<AngleSliderView, AngleSliderOptions, AngleSliderInputProps>

/** The root's `aria-labelledby`: the Field's label or its own, then the mounted Label. */
const rootLabelledBy = {
  ...inputLabelledBy,
  '~eval': (
    out: Record<string, string | undefined>,
    name: string,
    _entry: object,
    owner: {
      ids?: { resolve(target: string, key: unknown, tracker: unknown): string | undefined }
    },
    state: AngleSliderView,
    _options: AngleSliderOptions,
    _props: unknown,
    tracker: unknown,
  ) => {
    out[name] = owner.ids?.resolve('fieldLabel', undefined, tracker) ?? state.labelId
  },
} as unknown as AttrNames<AngleSliderView, AngleSliderOptions, object>

/** The input's `aria-describedby`: the Thumb's own, else the Field's description. */
const inputDescribedBy = {
  '~names': ['aria-describedby'],
  compute: () => ({}),
  '~eval': (
    out: Record<string, string | undefined>,
    name: string,
    _entry: object,
    owner: {
      ids?: { resolve(target: string, key: unknown, tracker: unknown): string | undefined }
    },
    _state: AngleSliderView,
    _options: AngleSliderOptions,
    props: AngleSliderInputProps,
    tracker: unknown,
  ) => {
    out[name] =
      props['aria-describedby'] ?? owner.ids?.resolve('fieldDescription', undefined, tracker)
  },
} as unknown as AttrNames<AngleSliderView, AngleSliderOptions, AngleSliderInputProps>

let inputStyle: string | undefined
// So that VoiceOver's focus indicator matches the thumb's dimensions.
const getInputStyle = () =>
  (inputStyle ??= styleToString({ ...visuallyHidden, width: '100%', height: '100%' }))

function getAriaValueText(
  state: AngleSliderView,
  options: AngleSliderOptions,
  props: AngleSliderInputProps,
) {
  return getAngleSliderAriaValueText({
    value: getAngleSliderValue(state, options),
    locale: getRangeLocale(options.locale, state.hydrated),
    format: options.format,
    ariaValueText: props['aria-valuetext'],
    getAriaValueText: props.getAriaValueText,
  })
}

function getControlById(label: Element, id: string) {
  let root = label.getRootNode() as Document | ShadowRoot
  while ('host' in root) {
    const element = root.getElementById(id)
    if (element) return element
    root = root.host.getRootNode() as Document | ShadowRoot
  }
  return ownerDocument(label).getElementById(id)
}

// Available from Chrome 144+ (January 2026). Safari and Firefox already support it.
const focusWithVisible = (element: HTMLElement) =>
  element.focus({ focusVisible: true } as FocusOptions)

/** The Field as the input uses it (the scope `setField` received). */
interface AngleSliderFieldScope {
  readonly validationMode: string
  readonly focusOwnerRef: { current: unknown }
  readonly validation: { commit(value: unknown): void; inputRef?: { current: unknown } }
  setFocused(focused: boolean): void
  setTouched(touched: boolean): void
}

export interface AngleSliderApi {
  changeInput(next: number, reason: AngleSliderChangeReason, event: Event): void
  attachRoot(element: Element, part: PartContext): () => void
  attachControl(element: Element, part: PartContext): () => void
  attachInput(element: Element, part: PartContext): () => void
  attachLabel(element: Element, part: PartContext): () => void
  controlPointerDown(event: PointerEvent): void
  thumbPointerDown(event: PointerEvent): void
  inputChange(event: Event): void
  inputFocus(event: FocusEvent): void
  inputBlur(event: FocusEvent): void
  inputKeyDown(event: KeyboardEvent, part: PartContext): void
  labelClick(event: MouseEvent, part: PartContext): void
  /** Whether the input is being blurred and focused again to show `:focus-visible`. */
  isRestoringFocus(): boolean
}

interface AngleSliderRuntime {
  readonly api: AngleSliderApi
  destroy(): void
}

function createAngleSliderRuntime(context: {
  instance: AnyInstance
  state: object
  options: object
  set(key: string, value: unknown): void
  change(key: 'value', value: unknown, init: object): boolean
}): AngleSliderRuntime {
  const { instance } = context
  const state = context.state as AngleSliderView
  const options = context.options as AngleSliderOptions
  const set = (key: string, value: unknown) => context.set(key, value)
  let control: HTMLElement | null = null
  let input: HTMLInputElement | null = null
  let thumbOffset = 0
  let restoring = false
  let applied: number | undefined
  let track: ((focused: boolean) => void) | undefined
  const scope = () =>
    (instance.api as unknown as { fieldScope(): AngleSliderFieldScope | undefined }).fieldScope()
  const value = () => getAngleSliderValue(state, options)
  const disabled = () => isDisabled(state, options)

  const setValue = (next: number, reason: AngleSliderChangeReason, event: Event) => {
    if (next === (applied ?? value())) return false
    const kept = context.change('value', next, { reason, event })
    if (kept) applied = next
    return kept
  }
  const commit = (reason: string, event: Event) => {
    options.onValueCommitted?.(
      applied ?? value(),
      createGenericEventDetails(reason, event) as unknown as AngleSliderCommitDetails,
    )
  }
  const changeInput = (next: number, reason: AngleSliderChangeReason, event: Event) => {
    applied = undefined
    const kept = setValue(snapAngle(next, options.step), reason, event)
    scope()?.setTouched(true)
    if (kept) commit(reason, event)
  }
  // The value a change applied is the latest until the next render or gesture: the app may refuse it.
  const stopValue = instance.watch((tracker) => {
    void instance.view(tracker).state.value
    applied = undefined
  })

  // The Thumb stores its angular offset itself, before the Control's press handler runs.
  const controller = new ColorPointerController(() => ({
    surface: control,
    thumb: null,
    disabled: disabled(),
    readOnly: false,
    setValueAt(finger, rect, reason, event) {
      const next = getAngleSliderValueAtPointer({
        center: getColorWheelCenter(rect),
        finger,
        angleOffset: thumbOffset,
        step: options.step,
        largeStep: options.largeStep,
        snapToLargeStep: event.shiftKey,
      })
      return next !== null && setValue(next, reason, event)
    },
    commit,
    setDragging(dragging) {
      if (!dragging) thumbOffset = 0
      set('dragging', dragging)
    },
    focus: () => focusColorInput(input),
  }))

  // The Field's focused state belongs to the input while it has focus.
  const focus = (focused: boolean) => {
    const field = scope()
    if (!field) return
    track ??= createFieldFocusTracker(disabled, field.focusOwnerRef as never, (next) =>
      scope()?.setFocused(next),
    )
    track(focused)
  }

  const api: AngleSliderApi = {
    changeInput,
    attachRoot(el, part) {
      const rootCommit = () => {
        if (!disabled()) return
        // Firefox and Safari keep the focus on an element that becomes disabled.
        const focused = activeElement(ownerDocument(el))
        if (contains(el, focused)) (focused as HTMLElement).blur()
      }
      const stop = part.watchProps?.(rootCommit)
      rootCommit()
      return () => stop?.()
    },
    attachControl(el, part) {
      control = el as HTMLElement
      const unmount = controller.mount()
      const sync = () => controller.syncDisabled(disabled())
      const stop = part.watchProps?.(sync)
      sync()
      return () => {
        stop?.()
        unmount()
        if (control === el) control = null
      }
    },
    attachInput(el, part) {
      input = el as HTMLInputElement
      set('controlElement', el as HTMLElement)
      const validationRef = scope()?.validation.inputRef
      if (validationRef) validationRef.current = el
      let wasDisabled: boolean | undefined
      const named = new Timeout()
      const hasName = () => el.hasAttribute('aria-label') || el.hasAttribute('aria-labelledby')
      const sync = () => {
        const next = disabled()
        if (next !== wasDisabled) {
          if (wasDisabled !== undefined) focus(false)
          wasDisabled = next
          if ((el.getRootNode() as Document | ShadowRoot).activeElement === el) focus(true)
        }
        if (process.env.NODE_ENV === 'production') return
        if (hasName()) {
          named.clear()
          return
        }
        // A tick later, so a Field label that registers after the first commit counts.
        named.start(0, () => {
          if (!hasName()) warn(ANGLE_SLIDER_LABEL_WARNING)
        })
      }
      const stop = part.watchProps?.(sync)
      sync()
      return () => {
        stop?.()
        named.clear()
        focus(false)
        if (input === el) input = null
        if (state.controlElement === el) set('controlElement', undefined)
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
      applied = undefined
      controller.pointerDown(toColorPointerDownEvent(event))
    },
    thumbPointerDown(event) {
      if (!disabled()) thumbOffset = getAngleSliderThumbOffset(event, control, value())
    },
    inputChange(event) {
      if (input) changeInput(input.valueAsNumber, REASONS.inputChange, event)
    },
    inputFocus(event) {
      const wasRestoring = restoring
      restoring = false
      focus(true)
      if (wasRestoring) event.stopPropagation()
    },
    inputBlur(event) {
      if (restoring) {
        event.stopPropagation()
        return
      }
      const field = scope()
      field?.setTouched(true)
      focus(false)
      if (field?.validationMode === 'onBlur') field.validation.commit(value())
    },
    inputKeyDown(event, part) {
      if (event.defaultPrevented || !SLIDER_KEYS.has(event.key)) return
      if (SLIDER_COMPOSITE_KEYS.has(event.key)) event.stopPropagation()
      const next = getAngleSliderKeyDownValue({
        key: event.key,
        shiftKey: event.shiftKey,
        value: value(),
        step: options.step,
        largeStep: options.largeStep,
      })
      if (next === null) return
      const el = part.el as HTMLInputElement
      if (!matchesFocusVisible(el)) {
        restoring = true
        restoreFocusVisible(el)
      }
      changeInput(next, REASONS.keyboard, event)
      event.preventDefault()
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
    isRestoringFocus: () => restoring,
  }
  return {
    api,
    destroy() {
      stopValue()
    },
  }
}

// An instance destroyed and kept again in the same task (React's StrictMode) keeps its runtime.
const runtimes = new WeakMap<AnyInstance, AngleSliderRuntime>()
function release(instance: AnyInstance, runtime: AngleSliderRuntime) {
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
 * AngleSlider as a primitive (01 · The primitive): one value in degrees in one turn, 0 at the top
 * and clockwise. A `role="group"` root, a label, an `<output>` of the value, the control a pointer
 * presses and drags around its centre (`ColorPointerController`), an indicator turned to the value,
 * markers, and the thumb on the circle with its `<input type="range">` (the `input` slot, which a
 * renderer nests in the thumb). The Field comes from the `fieldControl` behavior; the input owns
 * its focus and touch.
 */
export const angleSliderPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'angle-slider',
  options: angleSliderOptions,
  uses: [
    /* @__PURE__ */ fieldControl({
      input: 'input',
      parts: ['label', 'value', 'control', 'indicator', 'marker', 'thumb'],
      value: getAngleSliderValue,
      labelable: () => 'input',
      ariaLabelWins: false,
      idOnRoot: true,
      focusParts: true,
      filled: false,
    }),
  ],
  state: () => ({
    dragging: false,
    hydrated: false,
    labelId: undefined as string | undefined,
    controlElement: undefined as HTMLElement | undefined,
  }),
  client: () => ({ hydrated: true }),
  api: (context): AngleSliderApi => {
    const { instance } = context
    let runtime = runtimes.get(instance)
    if (!runtime) runtimes.set(instance, (runtime = createAngleSliderRuntime(context as never)))
    const kept = runtime
    context.own(() => release(instance, kept))
    return runtime.api
  },
  slots: (slot) => ({
    root: slot({
      attrs: {
        role: 'group',
        id: (state, options) => options.id ?? state.field.id,
        'aria-labelledby': rootLabelledBy,
        style: (state, options) =>
          styleToString(getAngleSliderRootStyle(getAngleSliderValue(state, options))),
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
      props: {
        'aria-live': /* @__PURE__ */ opt.string({ internal: true }),
      },
      attrs: {
        // Off by default: it would announce every value of a drag. Reads the format and the
        // locale so a renderer that formats the text renders the part again when they change.
        'aria-live': (_, options, props) => (
          void options.format,
          void options.locale,
          props['aria-live'] ?? 'off'
        ),
        for: (state) => state.field.controlId ?? undefined,
        ...shared,
      },
      state: partState,
    }),
    control: slot({
      attrs: { style: styleToString(getColorSurfaceStyle()), ...shared },
      on: { pointerdown: (event, part) => part.api.controlPointerDown(event) },
      bind: (el, part) => part.api.attachControl(el, part),
      state: partState,
    }),
    indicator: slot({
      attrs: {
        style: (state, options) =>
          styleToString(getAngleSliderIndicatorStyle(getAngleSliderValue(state, options))),
        ...shared,
      },
      state: partState,
    }),
    marker: slot({
      props: {
        value: /* @__PURE__ */ opt.number({
          doc: 'The angle in degrees, normalised into one turn without snapping to `step`.',
        }),
      },
      attrs: {
        'aria-hidden': 'true',
        style: (_, __, props) => styleToString(getAngleSliderMarkerStyle(markerValueOf(props))),
        'data-active': (state, options, props) =>
          flag(
            getAngleSliderMarkerState(markerValueOf(props), getAngleSliderValue(state, options))
              .active,
          ),
        'data-filled': (state, options, props) =>
          flag(
            getAngleSliderMarkerState(markerValueOf(props), getAngleSliderValue(state, options))
              .filled,
          ),
        ...shared,
      },
      state: (state, options, props) => ({
        ...partState(state, options),
        ...getAngleSliderMarkerState(markerValueOf(props), getAngleSliderValue(state, options)),
      }),
    }),
    thumb: slot({
      attrs: {
        style: (state, options) =>
          styleToString(getAngleSliderThumbStyle(getAngleSliderValue(state, options))),
        ...shared,
      },
      on: { pointerdown: (event, part) => part.api.thumbPointerDown(event) },
      state: partState,
    }),
    input: slot({
      props: {
        'aria-label': /* @__PURE__ */ opt.string({ internal: true }),
        'aria-labelledby': /* @__PURE__ */ opt.string({ internal: true }),
        'aria-describedby': /* @__PURE__ */ opt.string({ internal: true }),
        'aria-valuetext': /* @__PURE__ */ opt.string({
          doc: 'A string value forwarded to the `aria-valuetext` attribute of the `input`.',
        }),
        getAriaValueText: /* @__PURE__ */ opt.callback<
          (formattedValue: string, value: number) => string
        >({
          doc: 'A function which returns a string value for the `aria-valuetext` attribute of the `input`.',
        }),
      },
      attrs: {
        'aria-label': (_, __, props) => props['aria-label'],
        'aria-labelledby': inputLabelledBy,
        'aria-describedby': inputDescribedBy,
        'aria-valuenow': (state, options) => String(getAngleSliderValue(state, options)),
        'aria-valuetext': getAriaValueText,
        disabled: (state, options) => flag(isDisabled(state, options)),
        form: (_, options) => options.form,
        id: (state) => state.field.controlId ?? undefined,
        max: (_, options) => String(getAnglePositions(options.step).last),
        min: '0',
        name: (state, options) => state.field.name ?? options.name,
        step: (_, options) => String(options.step),
        type: 'range',
        value: (state, options) => String(getAngleSliderValue(state, options)),
        style: getInputStyle,
        'aria-invalid': (state, options) =>
          state.field.valid === false && !isDisabled(state, options) ? 'true' : undefined,
      },
      on: {
        change: (event, part) => part.api.inputChange(event),
        focus: (event, part) => part.api.inputFocus(event),
        blur: (event, part) => part.api.inputBlur(event),
        keydown: (event, part) => part.api.inputKeyDown(event, part),
      },
      bind: (el, part) => part.api.attachInput(el, part),
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const angleSliderTags = {
  root: 'div',
  label: 'div',
  value: 'output',
  control: 'div',
  indicator: 'div',
  marker: 'div',
  thumb: 'div',
  input: 'input',
} as const

const FIELD_ATTRIBUTES = {
  'data-dragging': 'Present while the user is dragging.',
  'data-disabled': 'Present when the angle slider is disabled.',
  'data-valid': 'Present when the angle slider is in a valid state (when wrapped in Field.Root).',
  'data-invalid':
    'Present when the angle slider is in an invalid state (when wrapped in Field.Root).',
  'data-touched': 'Present when the angle slider has been touched (when wrapped in Field.Root).',
  'data-dirty': "Present when the angle slider's value has changed (when wrapped in Field.Root).",
  'data-focused': 'Present when the angle slider is focused (when wrapped in Field.Root).',
}
const UNDOCUMENTED = ['data-filled', ...Object.keys(FIELD_ATTRIBUTES)]
// The parts' state is the Root's, as React's types name it.
const ROOT_STATE_PROPS = {
  className: { type: 'string | ((state: AngleSliderRootState) => string | undefined)' },
  style: {
    type: 'React.CSSProperties | ((state: AngleSliderRootState) => React.CSSProperties | undefined)',
  },
  render: {
    type: 'React.ReactElement<unknown, string | React.JSXElementConstructor<any>> | ComponentRenderFn<HTMLProps, AngleSliderRootState>',
  },
}

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const angleSliderDocs = {
  component: 'AngleSlider',
  source: 'packages/ui-dom/src/angle-slider.ts',
  parts: {
    Control: {
      slot: 'control',
      export: 'AngleSliderControl',
      description:
        "The circle that takes presses and drags: the value follows the pointer's angle around its\ncenter.\nRenders a `<div>` element.",
      attributes: {},
      internal: UNDOCUMENTED,
      props: ROOT_STATE_PROPS,
    },
    Indicator: {
      slot: 'indicator',
      export: 'AngleSliderIndicator',
      description:
        'A layer the size of its box turned to the value, so a needle drawn at its top points at the\nvalue.\nRenders a `<div>` element.',
      attributes: {},
      internal: UNDOCUMENTED,
      props: ROOT_STATE_PROPS,
    },
    Label: {
      slot: 'label',
      export: 'AngleSliderLabel',
      description:
        "An accessible label that names the angle slider's input and group.\nRenders a `<div>` element.",
      attributes: {},
      internal: UNDOCUMENTED,
      props: ROOT_STATE_PROPS,
    },
    Marker: {
      slot: 'marker',
      export: 'AngleSliderMarker',
      description:
        'A decorative mark on the circle at its own value, hidden from assistive technology.\nRenders a `<div>` element.',
      attributes: {
        'data-active': 'Present when the marker is at the value.',
        'data-filled': 'Present when the marker lies on the arc from 0 to the value.',
        ...FIELD_ATTRIBUTES,
      },
      cssVariables: {
        '--angle-slider-marker-angle': {
          description: "The marker's own value in degrees.",
          type: 'angle',
        },
      },
      props: {
        value: {
          required: true,
          description: "The marker's place in degrees, normalised into one turn.",
        },
      },
    },
    Root: {
      slot: 'root',
      export: 'AngleSliderRoot',
      description:
        'Groups all parts of the angle slider: one value in degrees, 0 at the top and clockwise,\nwrapping at a full turn.\nRenders a `<div>` element.',
      options: true,
      attributes: FIELD_ATTRIBUTES,
      internal: ['data-filled'],
      accepted: ['id', 'aria-labelledby'],
      cssVariables: {
        '--angle-slider-angle': {
          description: 'The value in degrees, inherited by every part.',
          type: 'angle',
        },
      },
      props: {
        defaultValue: {
          type: 'number',
          description:
            'The uncontrolled value in degrees when the slider is initially rendered,\nnormalised into one turn and to the nearest position.\n\nTo render a controlled angle slider, use the `value` prop instead.',
        },
        value: {
          type: 'number',
          description:
            'The value in degrees, 0 at the top and clockwise.\nNormalised into one turn (`-90` is `270`, `450` is `90`) and to the nearest position.',
        },
        onValueChange: {
          type: '((value: number, eventDetails: AngleSliderRootChangeEventDetails) => void)',
          description:
            "Callback fired when the value changes.\n\nThe `eventDetails.reason` indicates what triggered the change:\n\n- `'input-change'` when the range input emits a change event (for example, from assistive technology)\n- `'track-press'` when the control is pressed\n- `'drag'` while dragging\n- `'keyboard'` for keyboard input\n- `'none'` when the change is triggered without a specific interaction",
        },
        onValueCommitted: {
          type: '((value: number, eventDetails: AngleSliderRootCommitEventDetails) => void)',
          description:
            'Callback fired when a change is committed: on release, per key, per input change.\nDoes not fire if the value did not change, or if the change was canceled.\n**Warning**: This is a generic event, not a change event.',
        },
        format: {
          type: 'Intl.NumberFormatOptions',
          description:
            "Options to format the value, merged over `{ style: 'unit', unit: 'degree', unitDisplay: 'narrow' }`.",
        },
        locale: {
          type: 'Intl.LocalesArgument',
          description:
            "The locale used by `Intl.NumberFormat` when formatting the value.\nDefaults to the user's runtime locale.\nWhen server rendering, `en-US` is used until hydration.",
        },
        form: {
          description:
            'Identifies the form that owns the slider input.\nUseful when the slider is rendered outside the form.',
        },
        step: {
          description:
            'The degrees between positions: `0, step, 2·step, …` below 360.\nWe recommend a step that divides 360.',
        },
        largeStep: {
          description:
            'The degrees moved by Page Up/Page Down and Shift + an arrow key, and the multiple a pointer snaps to while Shift is held.',
        },
      },
      omit: ['id'],
    },
    Thumb: {
      slot: 'thumb',
      export: 'AngleSliderThumb',
      description:
        'The thumb on the circle at the value. It holds the visually hidden `<input type="range">` that\ntakes focus and the keys.\nRenders a `<div>` element and a nested `<input type="range">`.',
      attributes: {},
      internal: UNDOCUMENTED,
      accepted: ['aria-describedby', 'aria-label', 'aria-labelledby', 'tabIndex'],
      props: {
        ...ROOT_STATE_PROPS,
        'aria-valuetext': {
          type: 'string',
          default: null,
          required: false,
          description:
            'A string value forwarded to the [`aria-valuetext`](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-valuetext) attribute of the `input`.\nIgnored when `getAriaValueText` is provided.',
        },
        getAriaValueText: {
          type: '((formattedValue: string, value: number) => string) | null',
          default: null,
          required: false,
          description:
            'A function which returns a string value for the [`aria-valuetext`](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-valuetext) attribute of the `input`.\nReceives the visible text ("90°") and the value. By default the value is spelled with the long unit ("90 degrees").',
        },
        inputRef: {
          type: 'React.Ref<HTMLInputElement>',
          default: null,
          required: false,
          description: 'A ref to access the nested input element.',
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
      },
    },
    Value: {
      slot: 'value',
      export: 'AngleSliderValue',
      description: 'Displays the value as text: "90°" by default.\nRenders an `<output>` element.',
      attributes: {},
      internal: UNDOCUMENTED,
      accepted: ['aria-live'],
      props: {
        children: {
          type: '((formattedValue: string, value: number) => React.ReactNode) | null',
          default: null,
          required: false,
          description: 'Replaces the text: receives the formatted value and the value in degrees.',
        },
      },
    },
  },
}

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const angleSliderSamples = {
  value: [0, 90, -45],
  defaultValue: [undefined, 200],
  step: [undefined, 15],
}

export const angleSliderTree: PartTree = {
  component: 'AngleSlider',
  root: {
    part: 'Field.Root',
    when: 'field',
    props: { name: 'rotation' },
    children: [
      { part: 'Field.Label', children: ['Rotation'] },
      {
        part: 'Root',
        keep: true,
        options: true,
        bind: {
          value: 'value',
          'aria-labelledby': { when: ['!label', '!field'], value: 'external-label' },
        },
        handlers: { onValueChange: 'value?' },
        children: [
          { part: 'Label', when: 'label', children: ['Rotation'] },
          {
            part: 'Control',
            children: [
              { part: 'Indicator' },
              { part: 'Marker', props: { value: 0 } },
              { part: 'Marker', props: { value: 90 } },
              { part: 'Marker', props: { value: 180 } },
              { part: 'Marker', props: { value: 270 } },
              { part: 'Thumb' },
            ],
          },
          { part: 'Value' },
        ],
      },
      { part: 'Field.Description', children: ['The angle in degrees'] },
    ],
  },
}
