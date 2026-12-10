import {
  REASONS,
  createFieldFocusTracker,
  getColorAreaState,
  getColorAreaValueAtPointer,
  getColorChannelGradient,
  getColorChannelState,
  getColorChannelValueAtPointer,
  getColorPickerFormValue,
  getColorPickerInputText,
  getColorPickerModel,
  getColorPickerTriggerLabel,
  getColorPickerValue,
  getColorWheelAngle,
  getColorWheelGradient,
  getColorWheelThumbPosition,
  getColorWheelValueAtPointer,
  parseColor,
  reconcileWorkingColor,
  setColorAreaValue,
  setColorPickerChannel,
  styleToString,
  toNativeEvent,
  toWorkingColor,
} from '@hamur/ui-core'
import type {
  Color,
  ColorAreaState,
  ColorChannel,
  ColorChannelState,
  ColorFormat,
  ColorGamut,
  ColorPickerChangeReason,
  ColorPickerLabels,
  ColorPickerModel,
  Props,
  WorkingColor,
  WorkingColorSpace,
} from '@hamur/ui-core'
import {
  defineOptions,
  definePrimitive,
  fieldControl,
  hiddenInputStyle,
  linked,
  opt,
  pressable,
} from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  AttrNames,
  FieldState,
  ResolvedOptions,
  PartTree,
} from '@hamur/ui-core/primitive/index'
import { ownerWindow } from '@hamur/ui-utils/owner'
import { contains } from '@hamur/ui-utils/shadowDom'
import {
  ColorEyeDropperController,
  ColorPickerInputController,
  ColorPointerController,
  FormResetListener,
  checkColorPickerValue,
  createColorPickerPartDetails,
  focusColorInput,
  getColorAreaInputValueText,
  getColorAreaThumbStyle,
  getColorPickerFocusTarget,
  getColorPickerInitialFocus,
  getColorRangeInputProps,
  getColorSliderThumbStyle,
  getColorSliderValueText,
  getColorStyle,
  getColorSurfaceStyle,
  getColorWheelCenter,
  handleColorAreaKeyDown,
  handleColorRangeKeyDown,
  isEyeDropperSupported,
  isFocusInColorPicker,
  toColorPointerDownEvent,
} from './colorPicker'
import type { ColorPickerActions, ColorPickerChangeDetails } from './colorPicker'
import type { FieldLike } from './primitive/fieldControl'
import { GroupFieldLink } from './primitive/groupField'
import type { GroupFieldInput, GroupFieldKind } from './primitive/groupField'
const flag = (on: unknown) => (on ? '' : undefined)
const same = (a: unknown[] | undefined, b: unknown[]) =>
  a !== undefined && a.every((part, index) => Object.is(part, b[index]))

/** The working color the controls show, with the value it stands for and its space. */
export interface ColorPickerWorkingState {
  readonly color: WorkingColor | null
  readonly value: string | null
  readonly space: WorkingColorSpace
}

export type ColorPickerCommitDetails = ReturnType<typeof createColorPickerPartDetails>

const colorPickerOptions = /* @__PURE__ */ defineOptions({
  value: /* @__PURE__ */ opt.value<string | null, ColorPickerChangeReason>({
    controlled: true,
    default: null,
    reasons: [
      REASONS.trackPress,
      REASONS.drag,
      REASONS.keyboard,
      REASONS.inputBlur,
      REASONS.inputPaste,
      REASONS.inputClear,
      REASONS.eyeDropper,
      REASONS.itemPress,
      REASONS.none,
    ],
    doc: 'The color, any CSS color string, or `null` for no color.',
  }),
  onValueCommitted: /* @__PURE__ */ opt.callback<
    (value: string | null, details: ColorPickerCommitDetails) => void
  >({ doc: 'Event handler called when an interaction ends.' }),
  format: /* @__PURE__ */ opt.value<ColorFormat>({
    default: 'hex' as ColorFormat,
    doc: 'The format of the emitted and submitted string.',
  }),
  colorSpace: /* @__PURE__ */ opt.value<WorkingColorSpace>({
    default: 'hsv' as WorkingColorSpace,
    doc: 'The space the Area, the sliders and the Wheel work in.',
  }),
  gamut: /* @__PURE__ */ opt.value<ColorGamut>({
    default: 'srgb' as ColorGamut,
    doc: 'With `colorSpace="oklch"`, the gamut the controls map the color into.',
  }),
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the component should ignore user interaction.',
  }),
  readOnly: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the user should be unable to change the color.',
  }),
  required: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the user must choose a color before submitting a form.',
  }),
  labels: /* @__PURE__ */ opt.value<Partial<ColorPickerLabels> | undefined>({
    doc: 'The texts, in English by default.',
  }),
  getColorName: /* @__PURE__ */ opt.callback<(color: Color) => string>({
    doc: 'Names a color in place of the generated name.',
  }),
  locale: /* @__PURE__ */ opt.value<Intl.LocalesArgument | undefined>({
    doc: 'The locale of the numbers in value texts and channel inputs.',
  }),
  name: /* @__PURE__ */ opt.string({ doc: 'Identifies the field when a form is submitted.' }),
  form: /* @__PURE__ */ opt.string({ doc: 'Identifies the form that owns the hidden input.' }),
  /** The locale the renderer formats with (`locale`, or `en-US` while hydrating). */
  formatLocale: /* @__PURE__ */ opt.value<Intl.LocalesArgument | undefined>({ internal: true }),
  direction: /* @__PURE__ */ opt.value<'ltr' | 'rtl'>({ internal: true, default: 'ltr' }),
  /** The Root's `aria-label` and `aria-labelledby`, which name the popup and the range inputs. */
  ariaLabel: /* @__PURE__ */ opt.string({ internal: true }),
  ariaLabelledBy: /* @__PURE__ */ opt.string({ internal: true }),
  /** Whether the popup is open (`false` inline): an open eyedropper closes with it. */
  open: /* @__PURE__ */ opt.boolean({ internal: true }),
  /** The popup's element, where focus stays in the picker. */
  getPopup: /* @__PURE__ */ opt.value<(() => Element | null) | undefined>({ internal: true }),
})

export type ColorPickerOptions = ResolvedOptions<typeof colorPickerOptions> & {
  readonly defaultValue?: string | null | undefined
}

interface ColorPickerRuntime {
  shownFrom?: ColorPickerWorkingState
  shown?: ColorPickerWorkingState
  modelKey?: unknown[]
  model?: ColorPickerModel
  /** The value of the last kept change. */
  lastEmitted?: string | null | undefined
  /** The working state a change kept, until the next commit of the Root reads it. */
  latest?: ColorPickerWorkingState | undefined
  root?: Element | null
  trigger?: HTMLElement | null
  areaX?: HTMLElement | null
  input?: HTMLElement | null
  readonly inputs: Set<ColorPickerInputController>
  focus?: [unknown, (focused: boolean) => void]
}

export interface ColorPickerView {
  readonly value: string | null | undefined
  readonly working: ColorPickerWorkingState
  /** The Field label's id, which names the Root, the Trigger, the popup and the range inputs. */
  readonly labelId: string | undefined
  readonly eyeDropperSupported: boolean
  readonly eyeDropperActive: boolean
  readonly field: FieldState
  readonly runtime: ColorPickerRuntime
}

const isDisabled = (state: ColorPickerView, options: ColorPickerOptions) =>
  Boolean(state.field.disabled || options.disabled)

/** The working state the controls show: the kept one, reconciled with a value set from outside. */
function shownOf(state: ColorPickerView, options: ColorPickerOptions): ColorPickerWorkingState {
  const current = state.value ?? null
  const { working, runtime } = state
  const space = options.colorSpace
  if (working.value === current && working.space === space) return working
  const { shown } = runtime
  if (runtime.shownFrom === working && shown?.value === current && shown.space === space) {
    return shown
  }
  runtime.shownFrom = working
  runtime.shown = {
    color: reconcileWorkingColor({
      value: current,
      previous: working.color,
      lastValue: runtime.lastEmitted,
      space,
      format: options.format,
      gamut: options.gamut,
    }),
    value: current,
    space,
  }
  return runtime.shown
}

/** The picker's model (core's `getColorPickerModel`), the same object while its inputs are. */
export function getColorPickerModelOf(
  state: ColorPickerView,
  options: ColorPickerOptions,
): ColorPickerModel {
  const { runtime } = state
  const shown = shownOf(state, options)
  const disabled = isDisabled(state, options)
  const key = [
    shown,
    options.format,
    options.colorSpace,
    options.gamut,
    disabled,
    options.readOnly,
    options.required,
    options.labels,
    options.formatLocale,
    options.getColorName,
  ]
  if (runtime.model && same(runtime.modelKey, key)) return runtime.model
  runtime.modelKey = key
  runtime.model = getColorPickerModel({
    value: shown.value,
    color: shown.color,
    format: options.format,
    colorSpace: options.colorSpace,
    gamut: options.gamut,
    disabled,
    readOnly: options.readOnly,
    required: options.required,
    labels: options.labels,
    locale: options.formatLocale,
    getColorName: options.getColorName,
  })
  return runtime.model
}

/** The form value: the color in `format`, whatever syntax the value was given in. */
const formValueOf = (state: ColorPickerView, options: ColorPickerOptions) => {
  const model = getColorPickerModelOf(state, options)
  return model.empty ? null : getColorPickerInputText(model)
}

/** The Field label, else the Root's `aria-labelledby`. */
export const getColorPickerLabelledBy = (state: ColorPickerView, options: ColorPickerOptions) =>
  state.labelId ?? options.ariaLabelledBy

const focusTargetOf = (runtime: ColorPickerRuntime) =>
  getColorPickerFocusTarget({
    trigger: runtime.trigger ?? null,
    areaX: runtime.areaX ?? null,
    input: runtime.input ?? null,
  })

export interface ColorPickerApi {
  readonly actions: ColorPickerActions
  /** Sets a typed or autofilled color (`null` clears); text that does not parse changes nothing. */
  setRaw(next: string | null, reason: ColorPickerChangeReason, event: Event): void
  /** Commits the Inputs' pending text before the popup closes. */
  flushInputs(event?: Event): void
  /** Keeps the shown working state and forgets the change the commit read. */
  settle(): void
  setLabelId(id: string | undefined): void
  /** Registers an element an invalid submit focuses (`trigger`, `areaX`, `input`). */
  setElement(name: 'trigger' | 'areaX' | 'input', element: HTMLElement | null): void
  /** Focus entered the Root or the popup. */
  focusIn(): void
  /** Focus left the Root or the popup for `next`. */
  focusOut(next: EventTarget | null): void
  openEyeDropper(event: Event): void
  attachEyeDropper(element: HTMLElement): () => void
  fieldScope(): unknown
}

const COLOR_PICKER_FIELD: GroupFieldKind = {
  value: (instance) =>
    formValueOf(instance.state as ColorPickerView, instance.options as ColorPickerOptions),
  registration: (instance, _, disabled) => ({
    enabled: !disabled,
    name: (instance.options as ColorPickerOptions).name,
  }),
  formValue: (value) => value,
  filled: (value) => value !== null,
  dirty: (value, initial) => value !== initial,
  fillsOnMount: true,
  clearsControlId: false,
  errorsName: (instance, field) => field.name ?? (instance.options as ColorPickerOptions).name,
  control: (instance) => focusTargetOf((instance.state as ColorPickerView).runtime),
}

/**
 * The picker's side of its Field (`GroupFieldLink`): the Root registers the color in `format`,
 * and the Trigger, else the Area's x input, else Input, is the element an invalid submit focuses.
 * Each render also gives the picker the Field label, and each commit keeps the shown working
 * color.
 */
export class ColorPickerFieldLink extends GroupFieldLink {
  constructor(instance: AnyInstance) {
    super(instance, COLOR_PICKER_FIELD)
  }

  override write(input: GroupFieldInput) {
    ;(this.instance.api as unknown as ColorPickerApi).setLabelId(input.labelable.labelId)
    super.write(input)
  }

  override sync(next: GroupFieldInput) {
    super.sync(next)
    ;(this.instance.api as unknown as ColorPickerApi).settle()
  }
}

const rootState = (state: ColorPickerView, options: ColorPickerOptions) => ({
  disabled: isDisabled(state, options),
  readOnly: options.readOnly,
  required: options.required,
  empty: getColorPickerModelOf(state, options).empty,
})

const eyeDropperDisabled = (state: ColorPickerView, options: ColorPickerOptions) =>
  getColorPickerModelOf(state, options).disabled || !state.eyeDropperSupported

interface EyeDropperProps {
  nativeButton?: boolean
  focusableWhenDisabled?: boolean
  named?: boolean
}

/** An autofilled color (`input` and `change`): parsed and set with reason `none`. */
function autofill(
  event: Event,
  part: { el: Element; api: unknown; state: unknown; options: unknown },
) {
  const native = toNativeEvent(event)
  const state = part.state as ColorPickerView
  const options = part.options as ColorPickerOptions
  if (native.defaultPrevented || isDisabled(state, options) || options.readOnly) return
  const raw = (part.el as HTMLInputElement).value.trim()
  ;(part.api as ColorPickerApi).setRaw(raw === '' ? null : raw, REASONS.none, native)
}

const runtimeOf = (instance: AnyInstance) => (instance.state as ColorPickerView).runtime
const eyeDroppers = new WeakMap<AnyInstance, ColorEyeDropperController>()

/**
 * ColorPicker as a primitive (01 · The primitive): the Root (a `role="group"` holding the color,
 * its working color and its Field), the hidden input the renderer renders after it, the Value and
 * the EyeDropper. The Area, the channel sliders, the Wheel and Input are primitives of their own
 * (`colorPickerAreaPrimitive`, ...) linked to the Root's instance, each with its own pointer
 * session or text; the Trigger, the popup and the swatches compose Popover and ColorSwatch.
 */
export const colorPickerPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'color-picker',
  options: colorPickerOptions,
  uses: [
    /* @__PURE__ */ fieldControl({
      input: 'hiddenInput',
      value: formValueOf,
      disabled: isDisabled,
    }),
    /* @__PURE__ */ pressable({
      slot: 'eyeDropper',
      disabled: eyeDropperDisabled,
      native: (_: ColorPickerOptions, props: EyeDropperProps) => props.nativeButton ?? true,
      focusableWhenDisabled: (_: ColorPickerOptions, props: EyeDropperProps) =>
        props.focusableWhenDisabled ?? true,
    }),
  ],
  state: (options) => {
    const opts = options as ColorPickerOptions
    const value = (opts.value !== undefined ? opts.value : opts.defaultValue) ?? null
    const space = opts.colorSpace ?? ('hsv' as WorkingColorSpace)
    return {
      working: {
        color: reconcileWorkingColor({ value, previous: null, space }),
        value,
        space,
      } as ColorPickerWorkingState,
      labelId: undefined as string | undefined,
      eyeDropperSupported: false,
      eyeDropperActive: false,
      runtime: { inputs: new Set() } as ColorPickerRuntime,
    }
  },
  api: (context): Omit<ColorPickerApi, 'fieldScope'> => {
    const { instance } = context
    const view = () =>
      [
        instance.state as unknown as ColorPickerView,
        instance.options as ColorPickerOptions,
      ] as const
    const runtime = () => runtimeOf(instance)
    const latest = () => runtime().latest ?? shownOf(...view())
    const field = () =>
      (instance.api as unknown as ColorPickerApi).fieldScope() as FieldLike | undefined
    const emit = (next: ColorPickerWorkingState, details: ColorPickerChangeDetails) => {
      const last = latest()
      if (next.value === last.value) {
        if (next.color !== last.color) {
          runtime().latest = next
          context.set('working', next)
        }
        return true
      }
      const kept = (
        context.change as (key: 'value', value: unknown, init: object) => boolean | object
      )('value', next.value, { reason: details.reason, event: details.event, shared: details })
      if (!kept || details.isCanceled) return false
      runtime().lastEmitted = next.value
      runtime().latest = next
      context.set('working', next)
      return true
    }
    const actions: ColorPickerActions = {
      setColor(color, details) {
        const options = view()[1]
        return emit(
          {
            color,
            value: getColorPickerValue(color, options.format, options.gamut),
            space: options.colorSpace,
          },
          details,
        )
      },
      commit(reason, event) {
        const last = latest()
        view()[1].onValueCommitted?.(
          last.value,
          createColorPickerPartDetails(reason, last.color, event),
        )
      },
    }
    const track = (focused: boolean) => {
      const scope = field()
      if (!scope) return
      const kept = runtime()
      if (kept.focus?.[0] !== scope.focusOwnerRef) {
        kept.focus = [
          scope.focusOwnerRef,
          createFieldFocusTracker(
            () => isDisabled(...view()),
            scope.focusOwnerRef as never,
            (next) => field()?.setFocused(next),
          ),
        ]
      }
      kept.focus[1](focused)
    }
    const eyeDropper = () => {
      let controller = eyeDroppers.get(instance)
      if (!controller) {
        let element: HTMLElement | null = null
        controller = new ColorEyeDropperController(() => ({
          element,
          model: getColorPickerModelOf(...view()),
          actions,
          setActive: (active) => context.set('eyeDropperActive', active),
        }))
        const attach = (next: HTMLElement | null) => {
          element = next
        }
        eyeDroppers.set(instance, Object.assign(controller, { attach }))
      }
      return controller as ColorEyeDropperController & { attach(el: HTMLElement | null): void }
    }
    let wasOpen = view()[1].open
    const stopOpen = instance.watch((tracker) => {
      const open = (instance.view(tracker).options as ColorPickerOptions).open
      if (wasOpen && !open) eyeDroppers.get(instance)?.abort()
      wasOpen = open
    })
    context.own(stopOpen)
    return {
      actions,
      setRaw(next, reason, event) {
        const parsed = next == null ? null : parseColor(next)
        if (next != null && !parsed) return
        const { colorSpace } = view()[1]
        const color = parsed ? toWorkingColor(parsed, colorSpace, latest().color) : null
        emit(
          { color, value: next, space: colorSpace },
          createColorPickerPartDetails(reason, color, event),
        )
      },
      flushInputs(event) {
        for (const input of runtime().inputs) input.flush(REASONS.inputBlur, event)
      },
      settle() {
        const kept = runtime()
        kept.latest = undefined
        const shown = shownOf(...view())
        if (shown !== view()[0].working) context.set('working', shown)
      },
      setLabelId(id) {
        if (view()[0].labelId !== id) context.set('labelId', id)
      },
      setElement(name, element) {
        runtime()[name] = element
      },
      focusIn() {
        track(true)
      },
      focusOut(next) {
        const options = view()[1]
        if (isFocusInColorPicker(next, [runtime().root ?? null, options.getPopup?.() ?? null])) {
          return
        }
        const scope = field()
        scope?.setTouched(true)
        track(false)
        if (scope?.validationMode === 'onBlur') scope.validation.commit(formValueOf(...view()))
      },
      openEyeDropper(event) {
        if (eyeDropperDisabled(...view())) return
        eyeDropper().open(event)
      },
      attachEyeDropper(element) {
        const controller = eyeDropper()
        controller.attach(element)
        context.set('eyeDropperSupported', isEyeDropperSupported(ownerWindow(element)))
        return () => {
          controller.attach(null)
          controller.dispose()
        }
      },
    }
  },
  slots: (slot) => ({
    root: slot({
      attrs: {
        role: 'group',
        // The group's `id` is the author's.
        id: () => undefined,
        'aria-labelledby': (state) => state.labelId,
        // Only the hidden input carries the Field's invalid state.
        'aria-invalid': () => undefined,
        style: (state, options) => {
          const model = getColorPickerModelOf(state, options)
          return styleToString(getColorStyle(model.css, model.cssOpaque))
        },
        'data-disabled': (state, options) => flag(isDisabled(state, options)),
        'data-readonly': (_, options) => flag(options.readOnly),
        'data-required': (_, options) => flag(options.required),
        'data-empty': (state, options) => flag(getColorPickerModelOf(state, options).empty),
      },
      on: {
        focusin: (_, { api }) => (api as unknown as ColorPickerApi).focusIn(),
        focusout: (event, { api }) =>
          (api as unknown as ColorPickerApi).focusOut((event as FocusEvent).relatedTarget),
      },
      bind: (el, part) => {
        const { runtime } = part.state as ColorPickerView
        runtime.root = el
        let checked: unknown = {}
        const check = () => {
          const { value } = part.options as ColorPickerOptions
          if (Object.is(value, checked)) return
          checked = value
          checkColorPickerValue(value)
        }
        check()
        const stop = part.watchProps?.(check)
        return () => {
          stop?.()
          if (runtime.root === el) runtime.root = null
        }
      },
      state: rootState,
    }),
    hiddenInput: slot({
      attrs: {
        value: (state, options) => getColorPickerFormValue(formValueOf(state, options)),
        name: (state, options) => state.field.name ?? options.name,
        form: (_, options) => options.form,
        required: (_, options) => flag(options.required),
        readonly: (_, options) => flag(options.readOnly),
        disabled: (state, options) => flag(isDisabled(state, options)),
        tabindex: '-1',
        'aria-hidden': 'true',
        style: (state, options) => hiddenInputStyle(Boolean(state.field.name ?? options.name)),
      },
      on: {
        focus: (_, { state }) => focusTargetOf((state as ColorPickerView).runtime)?.focus(),
        invalid(_, { el }) {
          ;(el as HTMLElement).style.width = '1px'
          ;(el as HTMLElement).style.height = '1px'
        },
        input: autofill,
        change: autofill,
      },
      bind: (el, part) => {
        const api = part.api as unknown as ColorPickerApi
        const listener = new FormResetListener((event) => {
          api.setRaw((part.options as ColorPickerOptions).defaultValue ?? null, REASONS.none, event)
        })
        listener.sync(el as HTMLInputElement)
        const stop = part.watchProps?.(() => listener.sync(el as HTMLInputElement))
        return () => {
          stop?.()
          listener.dispose()
        }
      },
    }),
    value: slot({
      props: {
        format: /* @__PURE__ */ opt.value<ColorFormat | undefined>({
          doc: "The format of the text. The Root's `format` by default.",
        }),
      },
      attrs: {
        'data-empty': (state, options) => flag(getColorPickerModelOf(state, options).empty),
      },
      state: (state, options) => ({ empty: getColorPickerModelOf(state, options).empty }),
    }),
    eyeDropper: slot({
      props: {
        nativeButton: /* @__PURE__ */ opt.boolean({
          default: true,
          doc: 'Whether the component renders a native `<button>` element when replacing it via the `render` prop.',
        }),
        focusableWhenDisabled: /* @__PURE__ */ opt.boolean({
          default: true,
          doc: 'Whether the button stays focusable while disabled or unsupported.',
        }),
        /** Whether the application names the button (`aria-label`, `aria-labelledby` or text). */
        named: /* @__PURE__ */ opt.boolean({ internal: true }),
      },
      attrs: {
        'aria-label': (state, options, props) =>
          props.named ? undefined : getColorPickerModelOf(state, options).labels.eyeDropper,
        // `aria-disabled="false"` is left out.
        'aria-disabled': (state, options) =>
          eyeDropperDisabled(state, options) ? 'true' : undefined,
        'data-unsupported': (state) => flag(!state.eyeDropperSupported),
        'data-active': (state) => flag(state.eyeDropperActive),
        'data-disabled': (state, options) => flag(getColorPickerModelOf(state, options).disabled),
      },
      press: ({ api }, event) => (api as unknown as ColorPickerApi).openEyeDropper(event),
      bind: (el, part) =>
        (part.api as unknown as ColorPickerApi).attachEyeDropper(el as HTMLElement),
      state: (state, options) => ({
        unsupported: !state.eyeDropperSupported,
        active: state.eyeDropperActive,
        disabled: getColorPickerModelOf(state, options).disabled,
      }),
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`); the hidden input is the renderer's. */
export const colorPickerTags = {
  root: 'div',
  value: 'span',
  eyeDropper: 'button',
} as const

/** What the Value renders: the text in `format` (`''` while empty), and the value and color. */
export function getColorPickerValueText(instance: AnyInstance, format: ColorFormat | undefined) {
  const model = getColorPickerModelOf(
    instance.state as ColorPickerView,
    instance.options as ColorPickerOptions,
  )
  const text = getColorPickerInputText(model, format)
  return { text, value: model.empty ? null : text, color: model.color }
}

/**
 * The props the Trigger (a Popover Trigger) takes from the picker: named "Choose color, dark blue"
 * unless `named`, by the Field label and itself, `data-empty`, and disabled with the picker.
 */
export function getColorPickerTriggerProps(
  instance: AnyInstance,
  props: { named: boolean; id: string | undefined; disabled?: boolean | undefined },
) {
  const state = instance.state as ColorPickerView
  const options = instance.options as ColorPickerOptions
  const model = getColorPickerModelOf(state, options)
  const labelledBy = getColorPickerLabelledBy(state, options)
  return {
    'aria-label': props.named ? undefined : getColorPickerTriggerLabel(model),
    'aria-labelledby': props.named || !labelledBy ? undefined : `${labelledBy} ${props.id}`,
    'data-empty': model.empty ? '' : undefined,
    disabled: model.disabled || props.disabled,
  }
}

/** The popup's name: the Field label or the Root's `aria-labelledby`, else the Root's `aria-label`. */
export function getColorPickerPopupLabel(instance: AnyInstance) {
  const state = instance.state as ColorPickerView
  const options = instance.options as ColorPickerOptions
  const labelledBy = getColorPickerLabelledBy(state, options)
  return { label: labelledBy ? undefined : options.ariaLabel, labelledBy }
}

/** The element the popup focuses when it opens: the Area's x input, else Input, in the popup. */
export function getColorPickerPopupInitialFocus(instance: AnyInstance, popup: Element | null) {
  const { runtime } = instance.state as ColorPickerView
  return getColorPickerInitialFocus(popup, [runtime.areaX ?? null, runtime.input ?? null])
}

// ---------------------------------------------------------------------------------------------
// The parts with a scope of their own: each is a primitive linked to the Root's instance.
// ---------------------------------------------------------------------------------------------

type PickerLink = {
  instance: AnyInstance
  state: ColorPickerView
  options: ColorPickerOptions
}

interface ScopeView {
  readonly root: PickerLink | undefined
  readonly dragging: boolean
  readonly focused: boolean
  readonly runtime: ScopeRuntime
}

interface ScopeRuntime {
  key?: unknown[]
  value?: unknown
  controller?: ColorPointerController | ColorPickerInputController
  surface?: HTMLElement | null
  thumb?: HTMLElement | null
  x?: HTMLInputElement | null
  y?: HTMLInputElement | null
  input?: HTMLInputElement | null
  moving?: boolean
}

const rootInstanceOption = () =>
  /* @__PURE__ */ opt.value<AnyInstance | undefined>({ internal: true })

const scopeState = (opts: { root?: AnyInstance | undefined }) => ({
  root: { ...linked<typeof colorPickerPrimitive>(), initial: opts.root } as unknown as ReturnType<
    typeof linked<typeof colorPickerPrimitive>
  >,
  dragging: false,
  focused: false,
  runtime: {} as ScopeRuntime,
})

const pickerOf = (state: ScopeView) => {
  const root = state.root!
  return getColorPickerModelOf(root.state, root.options)
}
const actionsOf = (state: ScopeView) =>
  (state.root!.instance.api as unknown as ColorPickerApi).actions
const rtlOf = (state: ScopeView) => state.root!.options.direction === 'rtl'
const labelOf = (state: ScopeView) => ({
  label: state.root!.options.ariaLabel,
  labelledBy: getColorPickerLabelledBy(state.root!.state, state.root!.options),
})

/** A value derived from the scope's inputs, the same object while they are. */
function derived<T>(state: ScopeView, key: unknown[], make: () => T): T {
  const { runtime } = state
  if (runtime.value !== undefined && same(runtime.key, key)) return runtime.value as T
  runtime.key = key
  runtime.value = make()
  return runtime.value as T
}

const RANGE_NAMES = [
  'type',
  'id',
  'min',
  'max',
  'step',
  'value',
  'aria-valuenow',
  'aria-valuemin',
  'aria-valuemax',
  'aria-valuetext',
  'aria-orientation',
  'aria-label',
  'aria-labelledby',
  'aria-roledescription',
  'aria-readonly',
  'disabled',
  'tabindex',
  'style',
]

const toAttribute = (value: unknown) =>
  value === undefined || value === null || value === false
    ? undefined
    : value === true
      ? ''
      : String(value)

/**
 * A range input's attributes (`getColorRangeInputProps`): one record for all of them (the escape
 * of rule 4). The renderer gives the input its id as the `inputId` prop too, as the input is
 * labelled by the Root's label and itself.
 */
function rangeInput<St extends ScopeView, Op, Pr extends RangeProps>(
  compute: (state: St, options: Op, props: Pr, id: string | undefined) => Props,
) {
  return {
    '~names': RANGE_NAMES,
    compute: () => ({}),
    '~eval': (
      out: Record<string, string | undefined>,
      _name: string,
      _entry: object,
      _owner: object,
      state: St,
      options: Op,
      props: Pr,
    ) => {
      const record = compute(state, options, props, props.inputId)
      for (const name of RANGE_NAMES) {
        const key = name === 'tabindex' ? 'tabIndex' : name
        if (name === 'id') continue
        if (name === 'style') {
          out.style = styleToString(record.style as Record<string, unknown>)
          continue
        }
        if (name === 'aria-readonly') {
          out[name] = record[key] ? 'true' : undefined
          continue
        }
        out[name] = toAttribute(record[key])
      }
    },
  } as unknown as AttrNames<St, Op, Pr>
}

interface RangeProps {
  inputId?: string | undefined
  getAriaValueText?: ((channel: ColorChannel, color: WorkingColor) => string) | undefined
}

const inputIdProp = () => /* @__PURE__ */ opt.string({ internal: true })
const getAriaValueTextProp = () =>
  /* @__PURE__ */ opt.callback<(channel: ColorChannel, color: WorkingColor) => string>({
    doc: 'Replaces the value text: `channel` is the channel, `color` the working color.',
  })

/** The pointer session of a surface (`ColorPointerController`), made once per instance. */
function pointerOf(
  instance: AnyInstance,
  set: (key: string, value: unknown) => void,
  setValueAt: (
    state: ScopeView,
    finger: { x: number; y: number },
    rect: DOMRect,
    reason: ColorPickerChangeReason,
    event: Event,
  ) => boolean,
  input: () => HTMLInputElement | null | undefined,
) {
  const runtime = (instance.state as ScopeView).runtime
  if (runtime.controller instanceof ColorPointerController) return runtime.controller
  const state = () => instance.state as ScopeView
  runtime.controller = new ColorPointerController(() => {
    const model = pickerOf(state())
    return {
      surface: runtime.surface ?? null,
      thumb: runtime.thumb ?? null,
      disabled: model.disabled,
      readOnly: model.readOnly,
      setValueAt: (finger, rect, reason, event) => setValueAt(state(), finger, rect, reason, event),
      commit: (reason, event) => actionsOf(state()).commit(reason, event),
      setDragging: (dragging) => set('dragging', dragging),
      focus: () => focusColorInput(input()),
    }
  })
  return runtime.controller
}

export interface ColorPickerSurfaceApi {
  attachSurface(element: Element): () => void
  pointerDown(event: PointerEvent): void
}

/** Mounts the surface's pointer session and keeps its disabled state with the picker's. */
function attachSurface(instance: AnyInstance, controller: ColorPointerController, el: Element) {
  const runtime = (instance.state as ScopeView).runtime
  runtime.surface = el as HTMLElement
  const unmount = controller.mount()
  const stop = instance.watch((tracker) => {
    const model = pickerOf(instance.view(tracker).state as unknown as ScopeView)
    controller.syncDisabled(model.disabled || model.readOnly)
  })
  return () => {
    stop()
    unmount()
    if (runtime.surface === el) runtime.surface = null
  }
}

const surfaceAttrs = {
  'data-dragging': (state: ScopeView) => flag(state.dragging),
  'data-disabled': (state: ScopeView) => flag(pickerOf(state).disabled),
}
const thumbAttrs = {
  'data-dragging': (state: ScopeView) => flag(state.dragging),
  'data-focused': (state: ScopeView) => flag(state.focused),
}
const thumbState = (state: ScopeView) => ({ dragging: state.dragging, focused: state.focused })
const bindThumb = (el: Element, part: { state: unknown }) => {
  const runtime = (part.state as ScopeView).runtime
  runtime.thumb = el as HTMLElement
  return () => {
    if (runtime.thumb === el) runtime.thumb = null
  }
}

const stepped = /* @__PURE__ */ new WeakSet<EventTarget>()

/**
 * Whether the event is a range input's `change` after its `input` events: a browser fires both
 * for one step (a pointer drag only `input`), and the `input` events applied it.
 */
function isRepeatedChange(event: Event) {
  const input = event.target as EventTarget
  if (event.type === 'input') {
    stepped.add(input)
    return false
  }
  return stepped.delete(input)
}

/** Applies a range input's change: a change, then a commit (reason `none`). */
function changeChannel(
  state: ScopeView,
  event: Event,
  channel: ColorChannel,
  color: (value: number) => WorkingColor,
) {
  if (isRepeatedChange(event)) return
  const model = pickerOf(state)
  if (model.readOnly) return
  const next = color((event.target as HTMLInputElement).valueAsNumber)
  const actions = actionsOf(state)
  if (actions.setColor(next, createColorPickerPartDetails(REASONS.none, next, event, channel))) {
    actions.commit(REASONS.none, event)
  }
}

// Area ----------------------------------------------------------------------------------------

const areaOptions = /* @__PURE__ */ defineOptions({
  xChannel: /* @__PURE__ */ opt.value<ColorChannel | undefined>({
    doc: 'The channel along the x axis.',
  }),
  yChannel: /* @__PURE__ */ opt.value<ColorChannel | undefined>({
    doc: 'The channel along the y axis.',
  }),
  xStep: /* @__PURE__ */ opt.value<number | undefined>({ doc: "The x channel's step." }),
  yStep: /* @__PURE__ */ opt.value<number | undefined>({ doc: "The y channel's step." }),
  xLargeStep: /* @__PURE__ */ opt.value<number | undefined>({
    doc: "The x channel's step with Shift.",
  }),
  yLargeStep: /* @__PURE__ */ opt.value<number | undefined>({
    doc: "The y channel's step with Shift and Page Up or Page Down.",
  }),
  root: rootInstanceOption(),
})
type AreaOptions = ResolvedOptions<typeof areaOptions>
interface AreaView extends ScopeView {
  /** The axis a key just moved, whose channel the value text names alone. */
  readonly changed: 'x' | 'y' | null
}

/** The Area's state (core's `getColorAreaState`), the same object while its inputs are. */
export function getColorPickerAreaState(state: AreaView, options: AreaOptions): ColorAreaState {
  const model = pickerOf(state)
  const rtl = rtlOf(state)
  const { xChannel, yChannel, xStep, yStep, xLargeStep, yLargeStep } = options
  return derived(
    state,
    [model, xChannel, yChannel, xStep, yStep, xLargeStep, yLargeStep, rtl],
    () =>
      getColorAreaState(model, { xChannel, yChannel, xStep, yStep, xLargeStep, yLargeStep, rtl }),
  )
}

export interface ColorPickerAreaApi extends ColorPickerSurfaceApi {
  inputKeyDown(event: KeyboardEvent): void
  inputChange(event: Event, axis: 'x' | 'y'): void
  inputFocus(): void
  inputBlur(event: FocusEvent): void
}

const areaAxis = (axis: 'x' | 'y') => ({
  props: { inputId: inputIdProp(), getAriaValueText: getAriaValueTextProp() },
  attrs: {
    range: rangeInput<AreaView, AreaOptions, RangeProps>((state, options, props, id) => {
      const model = pickerOf(state)
      const area = getColorPickerAreaState(state, options)
      return getColorRangeInputProps({
        model,
        state: area[axis],
        orientation: axis === 'x' ? 'horizontal' : 'vertical',
        id,
        ...labelOf(state),
        valueText: getColorAreaInputValueText(
          model,
          area,
          axis,
          state.changed,
          props.getAriaValueText,
        ),
        tabIndex: axis === 'x' ? 0 : -1,
        roleDescription: model.labels.areaRoleDescription,
      })
    }),
  },
  on: {
    keydown: (event: KeyboardEvent, { api }: { api: unknown }) =>
      (api as ColorPickerAreaApi).inputKeyDown(event),
    input: (event: Event, { api }: { api: unknown }) =>
      (api as ColorPickerAreaApi).inputChange(event, axis),
    change: (event: Event, { api }: { api: unknown }) =>
      (api as ColorPickerAreaApi).inputChange(event, axis),
    focus: (_: FocusEvent, { api }: { api: unknown }) => (api as ColorPickerAreaApi).inputFocus(),
    blur: (event: FocusEvent, { api }: { api: unknown }) =>
      (api as ColorPickerAreaApi).inputBlur(event),
  },
  bind: (el: Element, part: { state: unknown }) => {
    const view = part.state as AreaView
    const { runtime } = view
    runtime[axis] = el as HTMLInputElement
    const picker = view.root?.instance.api as unknown as ColorPickerApi | undefined
    if (axis === 'x') picker?.setElement('areaX', el as HTMLElement)
    return () => {
      if (runtime[axis] === el) runtime[axis] = null
      if (axis === 'x' && runtimeOf(view.root!.instance).areaX === el) {
        picker?.setElement('areaX', null)
      }
    }
  },
})

/**
 * ColorPicker's Area: the surface of two channels (`root`), its thumb, and the thumb's two
 * visually hidden range inputs (`inputX`, `inputY`, one Tab stop) that the renderer nests in the
 * thumb. Linked to the picker's instance by its `root` option.
 */
export const colorPickerAreaPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'color-picker-area',
  options: areaOptions,
  state: (opts) => ({ ...scopeState(opts), changed: null as 'x' | 'y' | null }),
  api: (context): ColorPickerAreaApi => {
    const { instance } = context
    const state = () => instance.state as unknown as AreaView
    const options = () => instance.options as AreaOptions
    const controller = pointerOf(
      instance,
      context.set as never,
      (view, finger, rect, reason, event) => {
        const model = pickerOf(view)
        const area = getColorPickerAreaState(view as AreaView, options())
        const { xStep, yStep } = options()
        const values = getColorAreaValueAtPointer(
          area,
          { rtl: rtlOf(view), rect, finger },
          { xStep, yStep },
        )
        const color = setColorAreaValue(model, area, values)
        return actionsOf(view).setColor(
          color,
          createColorPickerPartDetails(reason, color, event as PointerEvent),
        )
      },
      () => state().runtime.x,
    )
    return {
      attachSurface: (el) => attachSurface(instance, controller, el),
      pointerDown: (event) => controller.pointerDown(toColorPointerDownEvent(event)),
      inputKeyDown(event) {
        const view = state()
        const model = pickerOf(view)
        const area = getColorPickerAreaState(view, options())
        handleColorAreaKeyDown({
          event,
          model,
          area,
          rtl: rtlOf(view),
          actions: actionsOf(view),
          setValues: (values) => setColorAreaValue(model, area, values),
          focusAxis(axis) {
            context.set('changed', axis)
            view.runtime.moving = true
            focusColorInput(view.runtime[axis])
            view.runtime.moving = false
          },
        })
      },
      inputChange(event, axis) {
        const view = state()
        const model = pickerOf(view)
        const area = getColorPickerAreaState(view, options())
        changeChannel(view, event, area[axis].channel, (value) =>
          setColorAreaValue(model, area, { [axis]: value }),
        )
      },
      inputFocus() {
        if (!state().runtime.moving) context.set('changed', null)
        context.set('focused', true)
      },
      inputBlur(event) {
        if (!contains(state().runtime.thumb ?? null, event.relatedTarget as Element | null)) {
          context.set('focused', false)
        }
      },
    }
  },
  slots: (slot) => ({
    root: slot({
      attrs: {
        style: (state, options) => {
          const area = getColorPickerAreaState(state as unknown as AreaView, options)
          return styleToString({
            ...getColorSurfaceStyle(),
            '--area-background': area.background,
            '--hue-color': area.hueColor,
          })
        },
        ...surfaceAttrs,
        'data-readonly': (state) => flag(pickerOf(state as unknown as ScopeView).readOnly),
      },
      on: { pointerdown: (event, { api }) => api.pointerDown(event) },
      bind: (el, part) => part.api.attachSurface(el),
      state: (state) => {
        const model = pickerOf(state as unknown as ScopeView)
        return { dragging: state.dragging, disabled: model.disabled, readOnly: model.readOnly }
      },
    }),
    thumb: slot({
      attrs: {
        style: (state, options) =>
          styleToString(
            getColorAreaThumbStyle(getColorPickerAreaState(state as unknown as AreaView, options)),
          ),
        ...thumbAttrs,
        'data-out-of-gamut': (state) => flag(pickerOf(state as unknown as ScopeView).outOfGamut),
      },
      bind: bindThumb,
      state: (state) => ({
        ...thumbState(state as unknown as ScopeView),
        outOfGamut: pickerOf(state as unknown as ScopeView).outOfGamut,
      }),
    }),
    inputX: slot(areaAxis('x') as never),
    inputY: slot(areaAxis('y') as never),
  }),
})

export const colorPickerAreaTags = {
  root: 'div',
  thumb: 'div',
  inputX: 'input',
  inputY: 'input',
} as const

// ChannelSlider and Wheel ---------------------------------------------------------------------

export interface ColorPickerRangeApi extends ColorPickerSurfaceApi {
  inputKeyDown(event: KeyboardEvent): void
  inputChange(event: Event): void
  setFocused(focused: boolean): void
}

const rangeOn = {
  keydown: (event: KeyboardEvent, { api }: { api: unknown }) =>
    (api as ColorPickerRangeApi).inputKeyDown(event),
  input: (event: Event, { api }: { api: unknown }) =>
    (api as ColorPickerRangeApi).inputChange(event),
  change: (event: Event, { api }: { api: unknown }) =>
    (api as ColorPickerRangeApi).inputChange(event),
  focus: (_: FocusEvent, { api }: { api: unknown }) =>
    (api as ColorPickerRangeApi).setFocused(true),
  blur: (_: FocusEvent, { api }: { api: unknown }) =>
    (api as ColorPickerRangeApi).setFocused(false),
}
const bindRangeInput = (el: Element, part: { state: unknown }) => {
  const { runtime } = part.state as ScopeView
  runtime.input = el as HTMLInputElement
  return () => {
    if (runtime.input === el) runtime.input = null
  }
}

/** The api of a one-channel surface: the ChannelSlider's or the Wheel's. */
function rangeApi(
  context: { instance: AnyInstance; set(key: string, value: unknown): void },
  channelOf: () => ColorChannelState,
  rtl: (view: ScopeView) => boolean,
  valueAt: (
    view: ScopeView,
    finger: { x: number; y: number },
    rect: DOMRect,
    channel: ColorChannelState,
  ) => number,
): ColorPickerRangeApi {
  const { instance } = context
  const state = () => instance.state as ScopeView
  const controller = pointerOf(
    instance,
    context.set,
    (view, finger, rect, reason, event) => {
      const channel = channelOf()
      const color = setColorPickerChannel(
        pickerOf(view),
        channel.channel,
        valueAt(view, finger, rect, channel),
      )
      return actionsOf(view).setColor(
        color,
        createColorPickerPartDetails(reason, color, event as PointerEvent, channel.channel),
      )
    },
    () => state().runtime.input,
  )
  return {
    attachSurface: (el) => attachSurface(instance, controller, el),
    pointerDown: (event) => controller.pointerDown(toColorPointerDownEvent(event)),
    inputKeyDown(event) {
      const view = state()
      const model = pickerOf(view)
      const channel = channelOf()
      handleColorRangeKeyDown({
        event,
        model,
        state: channel,
        rtl: rtl(view),
        actions: actionsOf(view),
        setValue: (value) => setColorPickerChannel(model, channel.channel, value),
      })
    },
    inputChange(event) {
      const view = state()
      const { channel } = channelOf()
      changeChannel(view, event, channel, (value) =>
        setColorPickerChannel(pickerOf(view), channel, value),
      )
    },
    setFocused: (focused) => context.set('focused', focused),
  }
}

const sliderOptions = /* @__PURE__ */ defineOptions({
  channel: /* @__PURE__ */ opt.value<ColorChannel>({
    required: true,
    doc: 'The channel the slider changes.',
  }),
  orientation: /* @__PURE__ */ opt.value<'horizontal' | 'vertical'>({
    default: 'horizontal' as 'horizontal' | 'vertical',
    doc: "The slider's orientation. A vertical slider reads from the bottom.",
  }),
  step: /* @__PURE__ */ opt.value<number | undefined>({
    doc: 'The step of the arrow keys and the pointer.',
  }),
  largeStep: /* @__PURE__ */ opt.value<number | undefined>({
    doc: 'The step with Shift and Page Up or Page Down.',
  }),
  root: rootInstanceOption(),
})
type SliderOptions = ResolvedOptions<typeof sliderOptions>

/** The slider's channel state and gradient, the same objects while their inputs are. */
export function getColorPickerSliderState(state: ScopeView, options: SliderOptions) {
  const model = pickerOf(state)
  const rtl = rtlOf(state)
  const { channel, step, largeStep, orientation } = options
  return derived(state, [model, channel, step, largeStep, orientation, rtl], () => ({
    channel: getColorChannelState(model, channel, { step, largeStep }),
    gradient: getColorChannelGradient(model.color, channel, {
      gamut: model.gamut,
      rtl,
      orientation,
    }),
  }))
}

/**
 * ColorPicker's ChannelSlider: a surface for one channel (`root`), its thumb, and the thumb's
 * visually hidden range input (`input`) that the renderer nests in the thumb.
 */
export const colorPickerChannelSliderPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'color-picker-channel-slider',
  options: sliderOptions,
  state: scopeState,
  api: (context): ColorPickerRangeApi => {
    const { instance } = context
    const options = () => instance.options as SliderOptions
    return rangeApi(
      context as never,
      () => getColorPickerSliderState(instance.state as ScopeView, options()).channel,
      (view) => options().orientation === 'horizontal' && rtlOf(view),
      (view, finger, rect, channel) => {
        const vertical = options().orientation === 'vertical'
        return getColorChannelValueAtPointer(
          {
            vertical,
            rtl: !vertical && rtlOf(view),
            rect,
            controlOffset: { start: 0, end: 0 },
            insetThumbOffset: 0,
            thumbCenterOffset: 0,
            finger,
          },
          channel.range,
          options().step,
        )
      },
    )
  },
  slots: (slot) => ({
    root: slot({
      attrs: {
        style: (state, options) =>
          styleToString({
            ...getColorSurfaceStyle(),
            '--channel-gradient': getColorPickerSliderState(state as unknown as ScopeView, options)
              .gradient,
          }),
        'data-orientation': (_, options) => options.orientation,
        ...surfaceAttrs,
      },
      on: { pointerdown: (event, { api }) => api.pointerDown(event) },
      bind: (el, part) => part.api.attachSurface(el),
      state: (state, options) => ({
        orientation: options.orientation,
        dragging: state.dragging,
        disabled: pickerOf(state as unknown as ScopeView).disabled,
      }),
    }),
    thumb: slot({
      attrs: {
        style: (state, options) =>
          styleToString(
            getColorSliderThumbStyle(
              getColorPickerSliderState(state as unknown as ScopeView, options).channel,
              options.orientation,
            ),
          ),
        ...thumbAttrs,
      },
      bind: bindThumb,
      state: (state) => thumbState(state as unknown as ScopeView),
    }),
    input: slot({
      props: { inputId: inputIdProp(), getAriaValueText: getAriaValueTextProp() },
      attrs: {
        range: rangeInput<ScopeView, SliderOptions, RangeProps>((state, options, props, id) => {
          const model = pickerOf(state)
          return getColorRangeInputProps({
            model,
            state: getColorPickerSliderState(state, options).channel,
            orientation: options.orientation,
            id,
            ...labelOf(state),
            valueText: getColorSliderValueText(model, options.channel, props.getAriaValueText),
          })
        }),
      },
      on: rangeOn,
      bind: bindRangeInput,
    }),
  }),
})

export const colorPickerChannelSliderTags = { root: 'div', thumb: 'div', input: 'input' } as const

const wheelOptions = /* @__PURE__ */ defineOptions({
  step: /* @__PURE__ */ opt.value<number | undefined>({
    doc: 'The step of the arrow keys and the pointer.',
  }),
  largeStep: /* @__PURE__ */ opt.value<number | undefined>({
    doc: 'The step with Shift and Page Up or Page Down.',
  }),
  root: rootInstanceOption(),
})
type WheelOptions = ResolvedOptions<typeof wheelOptions>

/** The Wheel's hue state and gradient, the same objects while their inputs are. */
export function getColorPickerWheelState(state: ScopeView, options: WheelOptions) {
  const model = pickerOf(state)
  const { step, largeStep } = options
  return derived(state, [model, step, largeStep], () => ({
    channel: getColorChannelState(model, 'hue', { step, largeStep }),
    gradient: getColorWheelGradient(model.color, model.gamut),
  }))
}

/**
 * ColorPicker's Wheel: the hue around a circle (`root`), its thumb, and the thumb's visually
 * hidden range input (`input`) that the renderer nests in the thumb.
 */
export const colorPickerWheelPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'color-picker-wheel',
  options: wheelOptions,
  state: scopeState,
  api: (context): ColorPickerRangeApi => {
    const { instance } = context
    return rangeApi(
      context as never,
      () =>
        getColorPickerWheelState(instance.state as ScopeView, instance.options as WheelOptions)
          .channel,
      () => false,
      (_, finger, rect) =>
        getColorWheelValueAtPointer({
          center: getColorWheelCenter(rect),
          finger,
          step: (instance.options as WheelOptions).step,
        }),
    )
  },
  slots: (slot) => ({
    root: slot({
      attrs: {
        style: (state, options) =>
          styleToString({
            ...getColorSurfaceStyle(),
            '--wheel-gradient': getColorPickerWheelState(state as unknown as ScopeView, options)
              .gradient,
          }),
        ...surfaceAttrs,
      },
      on: { pointerdown: (event, { api }) => api.pointerDown(event) },
      bind: (el, part) => part.api.attachSurface(el),
      state: (state) => ({
        dragging: state.dragging,
        disabled: pickerOf(state as unknown as ScopeView).disabled,
      }),
    }),
    thumb: slot({
      attrs: {
        style: (state, options) => {
          const view = state as unknown as ScopeView
          const position = getColorWheelThumbPosition(
            getColorPickerWheelState(view, options).channel.value,
          )
          return styleToString({
            position: 'absolute',
            left: position.left,
            top: position.top,
            translate: '-50% -50%',
            '--wheel-angle': getColorWheelAngle(pickerOf(view)),
          })
        },
        ...thumbAttrs,
      },
      bind: bindThumb,
      state: (state) => thumbState(state as unknown as ScopeView),
    }),
    input: slot({
      props: { inputId: inputIdProp() },
      attrs: {
        range: rangeInput<ScopeView, WheelOptions, RangeProps>((state, options, _, id) => {
          const model = pickerOf(state)
          return getColorRangeInputProps({
            model,
            state: getColorPickerWheelState(state, options).channel,
            orientation: 'horizontal',
            id,
            ...labelOf(state),
            valueText: getColorSliderValueText(model, 'hue'),
          })
        }),
      },
      on: rangeOn,
      bind: bindRangeInput,
    }),
  }),
})

export const colorPickerWheelTags = { root: 'div', thumb: 'div', input: 'input' } as const

// Input ---------------------------------------------------------------------------------------

const inputOptions = /* @__PURE__ */ defineOptions({
  format: /* @__PURE__ */ opt.value<ColorFormat | undefined>({
    doc: "The format of the text. The Root's `format` by default.",
  }),
  root: rootInstanceOption(),
})
type InputOptions = ResolvedOptions<typeof inputOptions>
interface InputView extends ScopeView {
  /** Raised when the edited text changes. */
  readonly revision: number
}

const textOf = (state: InputView, options: InputOptions) => {
  void state.revision
  const controller = state.runtime.controller as ColorPickerInputController | undefined
  return controller
    ? { text: controller.getText(), invalid: controller.isInvalid() }
    : { text: getColorPickerInputText(pickerOf(state), options.format), invalid: false }
}

export interface ColorPickerInputApi {
  readonly controller: ColorPickerInputController
  handle(name: 'onChange' | 'onKeyDown' | 'onPaste', event: Event): void
  blur(event: FocusEvent): void
  setFocused(focused: boolean): void
  attach(element: Element): () => void
}

/**
 * ColorPicker's Input: the color as text (`ColorPickerInputController`'s rule: commit on Enter,
 * blur and paste, Escape restores), linked to the picker's instance by its `root` option.
 */
export const colorPickerInputPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'color-picker-input',
  options: inputOptions,
  state: (opts) => ({ ...scopeState(opts), revision: 0 }),
  api: (context): ColorPickerInputApi => {
    const { instance } = context
    const state = () => instance.state as unknown as InputView
    const { runtime } = state()
    if (!(runtime.controller instanceof ColorPickerInputController)) {
      runtime.controller = new ColorPickerInputController(() => ({
        model: pickerOf(state()),
        format: (instance.options as InputOptions).format,
        actions: actionsOf(state()),
        onTextChange: () => context.set('revision', state().revision + 1),
      }))
    }
    const controller = runtime.controller
    const props = () => controller.getProps({ named: true }) as Record<string, (e: Event) => void>
    return {
      controller,
      handle: (name, event) => props()[name](event),
      blur(event) {
        props().onBlur(event)
        context.set('focused', false)
      },
      setFocused: (focused) => context.set('focused', focused),
      attach(element) {
        const view = state()
        const picker = view.root!.instance.api as unknown as ColorPickerApi
        const inputs = runtimeOf(view.root!.instance).inputs
        inputs.add(controller)
        picker.setElement('input', element as HTMLElement)
        return () => {
          inputs.delete(controller)
          if (runtimeOf(view.root!.instance).input === element) picker.setElement('input', null)
        }
      },
    }
  },
  slots: (slot) => ({
    root: slot({
      props: {
        /** Whether the application names the input (`aria-label` or `aria-labelledby`). */
        named: /* @__PURE__ */ opt.boolean({ internal: true }),
      },
      attrs: {
        type: 'text',
        value: (state, options) => textOf(state as unknown as InputView, options).text,
        autocomplete: 'off',
        spellcheck: 'false',
        'aria-label': (state, _, props) =>
          props.named ? undefined : pickerOf(state as unknown as ScopeView).labels.input,
        'aria-invalid': (state, options) =>
          textOf(state as unknown as InputView, options).invalid ? 'true' : undefined,
        readonly: (state) => flag(pickerOf(state as unknown as ScopeView).readOnly),
        disabled: (state) => flag(pickerOf(state as unknown as ScopeView).disabled),
        'data-invalid': (state, options) =>
          flag(textOf(state as unknown as InputView, options).invalid),
        'data-focused': (state) => flag(state.focused),
      },
      on: {
        input: (event, { api }) => api.handle('onChange', event),
        change: (event, { api }) => api.handle('onChange', event),
        keydown: (event, { api }) => api.handle('onKeyDown', event),
        paste: (event, { api }) => api.handle('onPaste', event),
        focus: (_, { api }) => api.setFocused(true),
        blur: (event, { api }) => api.blur(event),
      },
      bind: (el, part) => part.api.attach(el),
      state: (state, options) => ({
        invalid: textOf(state as unknown as InputView, options).invalid,
        focused: state.focused,
      }),
    }),
  }),
})

export const colorPickerInputTags = { root: 'input' } as const

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const colorPickerSamples = {
  value: ['#6699cc', null],
  defaultValue: [undefined, 'rgb(255 0 0 / 50%)'],
  format: [undefined, 'rgb'],
  colorSpace: [undefined, 'oklch'],
}

export const colorPickerTree: PartTree = {
  component: 'ColorPicker',
  root: {
    part: 'Field.Root',
    when: 'field',
    props: { name: 'background' },
    children: [
      { part: 'Field.Label', children: ['Background'] },
      {
        part: 'Root',
        keep: true,
        options: true,
        props: { locale: 'en-US' },
        bind: { value: 'value', 'aria-label': { when: '!field', value: 'Background' } },
        handlers: { onValueChange: 'value?' },
        children: [
          { part: 'Trigger', when: 'trigger' },
          {
            part: 'Portal',
            when: ['trigger', '!inPlace'],
            children: [
              {
                part: 'Positioner',
                keep: true,
                when: 'trigger',
                children: [
                  {
                    part: 'Popup',
                    keep: true,
                    when: 'trigger',
                    children: [
                      { part: 'Area', keep: true, children: [{ part: 'AreaThumb' }] },
                      {
                        part: 'ChannelSlider',
                        keep: true,
                        props: { channel: 'hue' },
                        children: [{ part: 'ChannelSliderThumb' }],
                      },
                      {
                        part: 'ChannelSlider',
                        keep: true,
                        props: { channel: 'alpha' },
                        children: [{ part: 'ChannelSliderThumb' }],
                      },
                      { part: 'Wheel', keep: true, children: [{ part: 'WheelThumb' }] },
                      { part: 'Input', keep: true },
                      { part: 'ChannelInput', keep: true, props: { channel: 'red' } },
                      { part: 'Swatch', keep: true },
                      { part: 'Value', keep: true },
                      { part: 'EyeDropper', keep: true },
                      { part: 'Close', children: ['Done'] },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
      { part: 'Field.Description', children: ['The page color'] },
    ],
  },
}
