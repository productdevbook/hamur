import {
  Fragment,
  Text,
  defineComponent,
  h,
  onBeforeUnmount,
  onMounted,
  onUpdated,
  provide,
  shallowRef,
  createTextVNode,
} from 'vue'
import type { Component, PropType, VNode } from 'vue'
import {
  REASONS,
  getColorChannelFormatOptions,
  getColorChannelState,
  setColorPickerChannel,
} from '@hamur/ui-core'
import type {
  ChangeEventDetails,
  Color,
  ColorChannel,
  ColorFormat,
  ColorGamut,
  ColorPickerChangeReason,
  ColorPickerLabels,
  FieldRootState,
  WorkingColor,
  WorkingColorSpace,
} from '@hamur/ui-core'
import { createColorPickerPartDetails, isColorPickerPartNamed } from '@hamur/ui-dom'
import {
  ColorPickerFieldLink,
  colorPickerAreaPrimitive,
  colorPickerAreaTags,
  colorPickerChannelSliderPrimitive,
  colorPickerChannelSliderTags,
  colorPickerInputPrimitive,
  colorPickerInputTags,
  colorPickerPrimitive,
  colorPickerTags,
  colorPickerWheelPrimitive,
  colorPickerWheelTags,
  getColorPickerLabelledBy,
  getColorPickerModelOf,
  getColorPickerPopupInitialFocus,
  getColorPickerPopupLabel,
  getColorPickerTriggerProps,
  getColorPickerValueText,
} from '@hamur/ui-dom/color-picker'
import type {
  ColorPickerApi,
  ColorPickerOptions,
  ColorPickerView,
} from '@hamur/ui-dom/color-picker'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import {
  FieldKey,
  LabelableKey,
  defaultFieldContext,
  defaultLabelableContext,
  useBaseUiId,
  useFieldContext,
} from '../internals'
import { useDirection } from '../direction-provider'
import { createParts, handlersOf, injectInstance, useOption } from '../primitive'
import type { PartComponent, PartLife, Parts, RootCapability } from '../primitive'
import { formControl, groupControl, useHiddenInput, withoutAttrs } from '../primitive-form'
import { useFormatLocale } from '../server'
import { getHiddenInputType } from '../valuePopup'
import {
  PopoverClose,
  PopoverPopup,
  PopoverPortal,
  PopoverPositioner,
  PopoverRoot,
  PopoverTrigger,
  usePopoverRootContext,
} from '../popover'
import type { PopoverChangeEventDetails } from '../popover'
import { NumberFieldInput, NumberFieldRoot } from '../number-field/base'
import type {
  NumberFieldChangeEventDetails,
  NumberFieldCommitEventDetails,
} from '../number-field/base'
import { ColorSwatchRoot } from '../color-swatch'
import { ColorPickerRootKey } from './context'

export interface ColorPickerRootState extends FieldRootState {
  /** Whether the user should be unable to change the color. */
  readOnly: boolean
  /** Whether the user must choose a color before submitting a form. */
  required: boolean
  /** Whether there is no color (the value is `null`). */
  empty: boolean
}

export type {
  ColorSwatchRootState as ColorPickerSwatchState,
  ColorSwatchRootLabels as ColorPickerSwatchLabels,
} from '../color-swatch'

export interface ColorPickerAreaState {
  /** Whether a pointer drags on the area. */
  dragging: boolean
  /** Whether the color picker is disabled. */
  disabled: boolean
  /** Whether the color picker is read-only. */
  readOnly: boolean
}
export interface ColorPickerAreaThumbState {
  /** Whether a pointer drags on the area. */
  dragging: boolean
  /** Whether one of the thumb's inputs has focus. */
  focused: boolean
  /** Whether the position lies outside the gamut. */
  outOfGamut: boolean
}
export interface ColorPickerChannelSliderState {
  /** The slider's orientation. */
  orientation: 'horizontal' | 'vertical'
  /** Whether a pointer drags on the slider. */
  dragging: boolean
  /** Whether the color picker is disabled. */
  disabled: boolean
}
export interface ColorPickerChannelSliderThumbState {
  /** Whether a pointer drags on the slider. */
  dragging: boolean
  /** Whether the thumb's input has focus. */
  focused: boolean
}
export interface ColorPickerWheelState {
  /** Whether a pointer drags on the wheel. */
  dragging: boolean
  /** Whether the color picker is disabled. */
  disabled: boolean
}
export interface ColorPickerWheelThumbState {
  /** Whether a pointer drags on the wheel. */
  dragging: boolean
  /** Whether the thumb's input has focus. */
  focused: boolean
}
export interface ColorPickerInputState {
  /** Whether the text does not parse as a color. */
  invalid: boolean
  /** Whether the input has focus. */
  focused: boolean
}
export interface ColorPickerValueState {
  /** Whether there is no color. */
  empty: boolean
}
export interface ColorPickerEyeDropperState {
  /** Whether the browser lacks the EyeDropper API (also before hydration). */
  unsupported: boolean
  /** Whether the eyedropper is open. */
  active: boolean
  /** Whether the color picker is disabled. */
  disabled: boolean
}

export type ColorPickerRootChangeEventReason = ColorPickerChangeReason
export type ColorPickerRootChangeEventDetails = ChangeEventDetails<ColorPickerChangeReason> & {
  /** The working color after the change; `null` when the color was cleared. */
  color: WorkingColor | null
  /** The channel that changed, when one did. */
  channel: string | undefined
}
export type ColorPickerRootCommitEventReason = ColorPickerChangeReason
export interface ColorPickerRootCommitEventDetails {
  reason: ColorPickerChangeReason
  event: Event
  /** The working color. */
  color: WorkingColor | null
}
export type ColorPickerRootOpenChangeEventReason =
  | 'trigger-press'
  | 'outside-press'
  | 'escape-key'
  | 'close-press'
  | 'focus-out'
  | 'imperative-action'
  | 'none'
export type ColorPickerRootOpenChangeEventDetails = PopoverChangeEventDetails
export type ColorPickerRootLabels = ColorPickerLabels

export const ColorPickerRootDataAttributes = {
  disabled: 'data-disabled',
  readonly: 'data-readonly',
  required: 'data-required',
  empty: 'data-empty',
  valid: 'data-valid',
  invalid: 'data-invalid',
  dirty: 'data-dirty',
  touched: 'data-touched',
  filled: 'data-filled',
  focused: 'data-focused',
} as const
export const ColorPickerRootCssVariables = {
  color: '--color',
  colorOpaque: '--color-opaque',
} as const
export const ColorPickerTriggerDataAttributes = {
  popupOpen: 'data-popup-open',
  disabled: 'data-disabled',
  empty: 'data-empty',
} as const
export const ColorPickerAreaDataAttributes = {
  dragging: 'data-dragging',
  disabled: 'data-disabled',
  readonly: 'data-readonly',
} as const
export const ColorPickerAreaCssVariables = {
  areaBackground: '--area-background',
  hueColor: '--hue-color',
} as const
export const ColorPickerAreaThumbDataAttributes = {
  dragging: 'data-dragging',
  focused: 'data-focused',
  outOfGamut: 'data-out-of-gamut',
} as const
export const ColorPickerChannelSliderDataAttributes = {
  orientation: 'data-orientation',
  dragging: 'data-dragging',
  disabled: 'data-disabled',
} as const
export const ColorPickerChannelSliderCssVariables = {
  channelGradient: '--channel-gradient',
} as const
export const ColorPickerChannelSliderThumbDataAttributes = {
  dragging: 'data-dragging',
  focused: 'data-focused',
} as const
export const ColorPickerWheelDataAttributes = { dragging: 'data-dragging' } as const
export const ColorPickerWheelCssVariables = { wheelGradient: '--wheel-gradient' } as const
export const ColorPickerWheelThumbDataAttributes = {
  dragging: 'data-dragging',
  focused: 'data-focused',
} as const
export const ColorPickerWheelThumbCssVariables = { wheelAngle: '--wheel-angle' } as const
export const ColorPickerInputDataAttributes = {
  invalid: 'data-invalid',
  focused: 'data-focused',
} as const
export const ColorPickerValueDataAttributes = { empty: 'data-empty' } as const
export const ColorPickerEyeDropperDataAttributes = {
  unsupported: 'data-unsupported',
  active: 'data-active',
  disabled: 'data-disabled',
} as const

type Props = Record<string, unknown>
type InputRefProp =
  | ((input: HTMLInputElement | null) => void)
  | { current: HTMLInputElement | null }

const MISSING =
  'Base UI: ColorPickerRootContext is missing. ColorPicker parts must be placed within <ColorPicker.Root>.'

/** The text of slot content before it renders: text, fragments and elements, not components. */
function getVNodeText(content: unknown): string {
  if (Array.isArray(content)) {
    return content.map(getVNodeText).join('')
  }
  if (typeof content === 'string' || typeof content === 'number') {
    return String(content)
  }
  if (content && typeof content === 'object' && 'type' in content) {
    const node = content as VNode
    return node.type === Text || node.type === Fragment || typeof node.type === 'string'
      ? getVNodeText(node.children)
      : ''
  }
  return ''
}

/** The picker the part is placed within. */
function useRootInstance() {
  const instance = injectInstance(colorPickerPrimitive)
  if (!instance) throw new Error(MISSING)
  return instance
}

const selectModel = (state: unknown, options: unknown) =>
  getColorPickerModelOf(state as ColorPickerView, options as ColorPickerOptions)

/** The picker's model, which changes with it. */
const useModel = (instance: AnyInstance) => useOption(instance, selectModel)

const actionsOf = (instance: AnyInstance) => (instance.api as unknown as ColorPickerApi).actions

const same = (a: Props, b: Props) => {
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length && keys.every((key) => Object.is(a[key], b[key]))
}

/**
 * What a root reads from its author's attributes (they are internal options): the options follow
 * them, as a render of the root that sees other attributes writes them again.
 */
const follows = new WeakMap<object, { last: Props; read(): Props }>()
function follow(props: object, read: () => Props) {
  follows.set(props, { last: read(), read })
  return read
}
function followed(props: object, sync: (() => void) | undefined) {
  const state = follows.get(props)!
  const next = state.read()
  if (!same(next, state.last)) {
    state.last = next
    sync?.()
  }
}

const group = groupControl(ColorPickerFieldLink, { scoped: false })

/**
 * The Root is its Field's control (`ColorPickerFieldLink`) with the hidden input after it. It reads
 * the Popover Root it is placed within (`open`, the popup element), the direction and the format
 * locale (en-US while hydrating when `locale` is not given); `aria-label` and `aria-labelledby` are
 * internal options that name the popup and the range inputs. The components inside read the
 * picker's model and actions through `ColorPickerRootKey`.
 */
const pickerRoot: RootCapability = {
  props: { inputRef: formControl.props.inputRef },
  before(props, attrs) {
    const store = usePopoverRootContext()
    const open = store.use('open')
    const direction = useDirection()
    const locale = useFormatLocale(() => props.locale as Intl.LocalesArgument | undefined)
    const getPopup = () => store.context.popupRef.current
    const named = follow(props, () => ({
      ariaLabel: attrs['aria-label'] as string | undefined,
      ariaLabelledBy: attrs['aria-labelledby'] as string | undefined,
    }))
    return () => ({
      open: open.value,
      getPopup,
      direction: direction.value,
      formatLocale: locale.value,
      ...named(),
    })
  },
  setup(instance, props, attrs, expose, sync) {
    const control = group.setup(instance, props, attrs, expose, sync)
    const field = useFieldContext()
    const hidden = useHiddenInput(
      instance,
      field.validation,
      () => props.inputRef as never,
      'hiddenInput',
    )
    const model = useModel(instance)
    provide(ColorPickerRootKey, {
      get model() {
        return model.value
      },
      actions: actionsOf(instance),
    })
    let root: Element | undefined
    // The Root renders a Fragment with the hidden input, so `$el` is the group.
    expose({
      get $el() {
        return root ?? null
      },
      instance,
    })
    return {
      attrs(rest) {
        void model.value
        followed(props, sync)
        return control.attrs(rest)
      },
      element: (element) => void (root = element),
      after: () => {
        const { name, required } = instance.options as { name?: string; required: boolean }
        const type = getHiddenInputType(
          field.provided,
          field.name.value ?? name,
          undefined,
          required,
          props.inputRef,
        )
        return [hidden({}, { type })]
      },
    }
  },
}

/** `Value` calls its default slot with `(value, color)`, as the mirror's function child. */
const valueLife: PartLife = (instance, props) => {
  const model = useModel(instance)
  return {
    children: (slot) => () => {
      void model.value
      const { text, value, color } = getColorPickerValueText(
        instance,
        props.format as ColorFormat | undefined,
      )
      return slot
        ? (slot as unknown as (...args: unknown[]) => VNode[])(value, color)
        : [createTextVNode(text)]
    },
  }
}

/** The EyeDropper is named by an author's `aria-label`, `aria-labelledby` or text. */
const eyeDropperLife: PartLife = (_instance, props, attrs) => {
  let named = false
  return {
    props: new Proxy(props, {
      get: (target, key) => (key === 'named' ? named : target[key as string]),
    }),
    children: (slot) => {
      const content = slot?.({ state: {} })
      named =
        attrs['aria-label'] != null ||
        attrs['aria-labelledby'] != null ||
        getVNodeText(content).trim() !== ''
      return slot && (() => content ?? [])
    },
  }
}

const parts = createParts(colorPickerPrimitive, colorPickerTags, pickerRoot, {
  value: valueLife,
  eyeDropper: eyeDropperLife,
})

const RootPart = parts.Root as unknown as Component

/**
 * Groups all parts of the color picker and holds the color. With a `Trigger` the editor parts
 * live in a popup; without one they render inline.
 * Renders a `<div>` element and a hidden `<input>` beside it.
 */
export const ColorPickerRoot = /* @__PURE__ */ defineComponent({
  name: 'ColorPickerRoot',
  inheritAttrs: false,
  props: {
    /** The color, any CSS color string, or `null` for no color. Use when controlled. */
    value: { type: String as PropType<string | null>, default: undefined },
    /** The color when the component is initially rendered. Use when uncontrolled. @default null */
    defaultValue: {
      type: String as PropType<string | null>,
      default: null,
    },
    /** The format of the emitted and submitted string. @default 'hex' */
    format: {
      type: String as PropType<ColorFormat>,
      default: 'hex',
    },
    /** The space the Area, the sliders and the Wheel work in. @default 'hsv' */
    colorSpace: {
      type: String as PropType<WorkingColorSpace>,
      default: 'hsv',
    },
    /** With `colorSpace="oklch"`, the gamut the controls map the color into. @default 'srgb' */
    gamut: { type: String as PropType<ColorGamut>, default: 'srgb' },
    /** Whether the popup is open. Use when controlled. Used only with a `Trigger`. */
    open: { type: Boolean, default: undefined },
    /** Whether the popup is initially open. Use when uncontrolled. @default false */
    defaultOpen: { type: Boolean, default: false },
    /** A ref to imperative actions: `unmount` and `close`. */
    actionsRef: { type: Object as PropType<{ current: unknown }>, default: undefined },
    /** Whether the rest of the page is inert while the popup is open. @default false */
    modal: {
      type: [Boolean, String] as PropType<boolean | 'trap-focus'>,
      default: false,
    },
    /** Whether the component should ignore user interaction. @default false */
    disabled: { type: Boolean, default: false },
    /**
     * Whether the user should be unable to change the color. The inputs stay focusable and the
     * value is submitted. @default false
     */
    readOnly: { type: Boolean, default: false },
    /** Whether the user must choose a color before submitting a form. @default false */
    required: { type: Boolean, default: false },
    /**
     * The texts, in English by default: the channel names, the value text templates, the color
     * name words, the Trigger, EyeDropper and Input names.
     */
    labels: { type: Object as PropType<Partial<ColorPickerLabels>>, default: undefined },
    /** Names a color (in value texts, swatches and the Trigger) in place of the generated name. */
    getColorName: { type: Function as PropType<(color: Color) => string>, default: undefined },
    /** The locale of the numbers in value texts and channel inputs. */
    locale: {
      type: [String, Array, Object] as PropType<Intl.LocalesArgument>,
      default: undefined,
    },
    /** Identifies the field when a form is submitted. */
    name: String,
    /** Identifies the form that owns the hidden input. */
    form: String,
    /** A ref to access the hidden input element. */
    inputRef: { type: [Object, Function] as PropType<InputRefProp>, default: undefined },
    id: String,
    render: { type: [Object, Function] as PropType<any>, default: undefined },
  },
  emits: {
    'update:value': (_value: string | null) => true,
    valueChange: (_value: string | null, _details: ColorPickerRootChangeEventDetails) => true,
    valueCommitted: (_value: string | null, _details: ColorPickerRootCommitEventDetails) => true,
    'update:open': (_open: boolean) => true,
    openChange: (_open: boolean, _details: ColorPickerRootOpenChangeEventDetails) => true,
    openChangeComplete: (_open: boolean) => true,
  },
  setup(props, { attrs, emit, slots, expose }) {
    const inner = shallowRef<{ $el: Element | null; instance: AnyInstance } | null>(null)
    expose({
      get $el() {
        return inner.value?.$el ?? null
      },
    })

    const handleOpenChange = (
      nextOpen: boolean,
      details: ColorPickerRootOpenChangeEventDetails,
    ) => {
      const instance = inner.value?.instance
      if (instance) {
        if (
          nextOpen &&
          getColorPickerModelOf(instance.state as never, instance.options as never).disabled
        ) {
          details.cancel()
          return
        }
        if (!nextOpen) (instance.api as unknown as ColorPickerApi).flushInputs(details.event)
      }
      emit('openChange', nextOpen, details)
      if (!details.isCanceled) emit('update:open', nextOpen)
    }
    const handleValueChange = (
      value: string | null,
      details: ColorPickerRootChangeEventDetails,
    ) => {
      emit('valueChange', value, details)
      if (!details.isCanceled) emit('update:value', value)
    }

    return () =>
      h(
        PopoverRoot,
        {
          open: props.open,
          defaultOpen: props.defaultOpen,
          modal: props.modal,
          actionsRef: props.actionsRef,
          onOpenChange: handleOpenChange as (open: boolean, details: any) => void,
          onOpenChangeComplete: (nextOpen: boolean) => emit('openChangeComplete', nextOpen),
        },
        {
          default: () =>
            h(
              RootPart,
              {
                ...attrs,
                value: props.value,
                defaultValue: props.defaultValue,
                format: props.format,
                colorSpace: props.colorSpace,
                gamut: props.gamut,
                disabled: props.disabled,
                readOnly: props.readOnly,
                required: props.required,
                labels: props.labels,
                getColorName: props.getColorName,
                locale: props.locale,
                name: props.name,
                form: props.form,
                inputRef: props.inputRef,
                id: props.id,
                render: props.render,
                onValueChange: handleValueChange,
                onValueCommitted: (
                  value: string | null,
                  details: ColorPickerRootCommitEventDetails,
                ) => emit('valueCommitted', value, details),
                ref: inner,
              },
              slots,
            ),
        },
      )
  },
})

/**
 * A button that opens the popup. It is named "Choose color" with the color's name ("Choose color,
 * dark blue") unless it has text or `aria-label`; a `ColorPicker.Swatch` inside shows the color.
 * Renders a `<button>` element.
 */
export const ColorPickerTrigger = /* @__PURE__ */ defineComponent({
  name: 'ColorPickerTrigger',
  inheritAttrs: false,
  props: {
    /** Whether the component should ignore user interaction. @default false */
    disabled: { type: Boolean, default: false },
    /** Whether the component renders a native `<button>` element. @default true */
    nativeButton: { type: Boolean, default: true },
    id: String,
    render: { type: [Object, Function] as PropType<any>, default: undefined },
  },
  setup(props, { attrs, slots, expose }) {
    const instance = useRootInstance()
    const model = useModel(instance)
    const labelledBy = useOption(instance, getColorPickerLabelledBy as never)
    const id = useBaseUiId(() => props.id)
    const api = () => instance.api as unknown as ColorPickerApi
    let trigger: { $el?: unknown } | null = null

    // The server render and the hydration read the slot's text; once mounted, the rendered text
    // counts, so a component's text is read as well.
    const renderedText = shallowRef<string | null>(null)
    const sync = () => {
      const element = trigger?.$el
      api().setElement('trigger', element instanceof HTMLElement ? element : null)
      renderedText.value = element instanceof HTMLElement ? (element.textContent ?? '') : ''
    }
    onMounted(sync)
    onUpdated(sync)
    onBeforeUnmount(() => api().setElement('trigger', null))
    expose({
      get $el() {
        return trigger?.$el ?? null
      },
    })

    return () => {
      void model.value
      void labelledBy.value
      const content = slots.default?.()
      const named = isColorPickerPartNamed({
        label: attrs['aria-label'],
        labelledBy: attrs['aria-labelledby'],
        text: renderedText.value ?? getVNodeText(content),
      })
      const picker = getColorPickerTriggerProps(instance, {
        named,
        id: id.value,
        disabled: props.disabled,
      })
      return h(
        PopoverTrigger,
        {
          'aria-label': picker['aria-label'],
          'aria-labelledby': picker['aria-labelledby'],
          'data-empty': picker['data-empty'],
          ...attrs,
          id: id.value,
          render: props.render,
          nativeButton: props.nativeButton,
          disabled: picker.disabled,
          ref: (value: any) => {
            trigger = value
          },
        },
        content === undefined ? undefined : { default: () => content },
      )
    }
  },
})

/**
 * The dialog that holds the editor parts, named by the Root's label. Focus moves to the Area's x
 * input when it opens, else to `ColorPicker.Input`.
 * Renders a `<div>` element.
 */
export const ColorPickerPopup = /* @__PURE__ */ defineComponent({
  name: 'ColorPickerPopup',
  inheritAttrs: false,
  props: {
    initialFocus: { type: null as unknown as PropType<any>, default: undefined },
    finalFocus: { type: null as unknown as PropType<any>, default: undefined },
    render: { type: [Object, Function] as PropType<any>, default: undefined },
  },
  setup(props, { attrs, slots, expose }) {
    const instance = useRootInstance()
    const store = usePopoverRootContext()
    const labelledBy = useOption(instance, getColorPickerLabelledBy as never)
    const api = () => instance.api as unknown as ColorPickerApi
    expose({
      get $el() {
        return store.context.popupRef.current
      },
    })
    const initialFocus = () =>
      getColorPickerPopupInitialFocus(instance, store.context.popupRef.current) ?? true
    // Focus in the popup is the picker's (the Field's focus and touch), as in the Root.
    const own = ['onFocusin', 'onFocusIn', 'onFocusout', 'onFocusOut']
    return () => {
      void labelledBy.value
      const named = attrs['aria-label'] != null || attrs['aria-labelledby'] != null
      const picker = getColorPickerPopupLabel(instance)
      return h(
        PopoverPopup,
        {
          'aria-label': named || picker.labelledBy ? undefined : picker.label,
          'aria-labelledby': named ? undefined : picker.labelledBy,
          ...withoutAttrs(attrs, own),
          onFocusin(event: FocusEvent) {
            for (const handler of handlersOf(attrs, 'focusin')) handler(event)
            api().focusIn()
          },
          onFocusout(event: FocusEvent) {
            for (const handler of handlersOf(attrs, 'focusout')) handler(event)
            api().focusOut(event.relatedTarget)
          },
          render: props.render,
          initialFocus: props.initialFocus === undefined ? initialFocus : props.initialFocus,
          finalFocus: props.finalFocus,
        },
        slots,
      )
    }
  },
})

/**
 * The capability of a part with a scope of its own (the Area, a ChannelSlider, the Wheel, Input):
 * its primitive is given the picker's instance, and `read` the options it takes from the author's
 * attributes.
 */
function scope(read: (attrs: Props) => Props = () => ({}), outside?: string): RootCapability {
  return {
    props: {},
    outside,
    before(props, attrs) {
      const root = useRootInstance()
      const options = follow(props, () => read(attrs))
      return () => ({ root, ...options() })
    },
    setup: (_instance, props, _attrs, _expose, sync) => ({
      attrs(rest) {
        followed(props, sync)
        return rest
      },
      after: () => [],
    }),
  }
}

/** A thumb's visually hidden range input is labelled by the picker's label and itself. */
const inputLife: PartLife = (_instance, props, attrs) => ({
  props: new Proxy(props, {
    get: (target, key) => (key === 'inputId' ? attrs.id : target[key as string]),
  }),
})

const getAriaValueTextProp = {
  /**
   * Replaces the value text of each input: `channel` is the input's channel, `color` the working
   * color.
   */
  getAriaValueText: {
    type: Function as PropType<(channel: ColorChannel, color: WorkingColor) => string>,
    default: undefined,
  },
}

interface ThumbProps {
  /**
   * Replaces the value text of each input: `channel` is the input's channel, `color` the working
   * color.
   */
  getAriaValueText?: ((channel: ColorChannel, color: WorkingColor) => string) | undefined
}

/** A thumb renders its inputs as its last children, each with an id of its own. */
function thumbLife(primitiveParts: () => Record<string, unknown>, slots: string[]) {
  const life: PartLife<ThumbProps> = (_instance, props) => {
    const ids = slots.map(() => useBaseUiId())
    return {
      children: (slot) => (slotProps) =>
        [
          ...(slot?.(slotProps) ?? []),
          ...slots.map((name, index) =>
            h(primitiveParts()[name] as Component, {
              id: ids[index].value,
              getAriaValueText: props.getAriaValueText,
            }),
          ),
        ] as VNode[],
    }
  }
  return life
}

const areaThumbLife = thumbLife(() => areaParts, ['InputX', 'InputY'])
areaThumbLife.props = getAriaValueTextProp
const sliderThumbLife = thumbLife(() => sliderParts, ['Input'])
sliderThumbLife.props = getAriaValueTextProp
const wheelThumbLife = thumbLife(() => wheelParts, ['Input'])

const areaParts = createParts(
  colorPickerAreaPrimitive,
  colorPickerAreaTags,
  scope(
    undefined,
    'Base UI: ColorPickerAreaContext is missing. ColorPicker.AreaThumb must be placed within <ColorPicker.Area>.',
  ),
  { thumb: areaThumbLife, inputX: inputLife, inputY: inputLife },
)
const sliderParts = createParts(
  colorPickerChannelSliderPrimitive,
  colorPickerChannelSliderTags,
  scope(
    undefined,
    'Base UI: ColorPickerChannelSliderContext is missing. ColorPicker.ChannelSliderThumb must be placed within <ColorPicker.ChannelSlider>.',
  ),
  { thumb: sliderThumbLife, input: inputLife },
)
const wheelParts = createParts(
  colorPickerWheelPrimitive,
  colorPickerWheelTags,
  scope(
    undefined,
    'Base UI: ColorPickerWheelContext is missing. ColorPicker.WheelThumb must be placed within <ColorPicker.Wheel>.',
  ),
  { thumb: wheelThumbLife, input: inputLife },
)
const inputParts = createParts(
  colorPickerInputPrimitive,
  colorPickerInputTags,
  scope((attrs) => ({
    named: attrs['aria-label'] != null || attrs['aria-labelledby'] != null,
  })),
)

/**
 * The two-dimensional surface of two channels (saturation by brightness by default). A press
 * sets both channels under the pointer and a drag continues outside it.
 * Renders a `<div>` element.
 */
export const ColorPickerArea: Parts<
  typeof colorPickerAreaPrimitive,
  typeof colorPickerAreaTags
>['Root'] = areaParts.Root

/**
 * The thumb of the area, placed from the two channels without measuring. It holds two visually
 * hidden range inputs, one per axis, which are one Tab stop: the arrow keys move focus to the
 * input of the axis they change.
 * Renders a `<div>` element.
 */
export const ColorPickerAreaThumb: PartComponent<
  typeof colorPickerAreaPrimitive,
  'thumb',
  ThumbProps
> = areaParts.Thumb

/**
 * A slider for one channel of the color (hue, alpha, a channel of the color space, or red, green
 * or blue), with Slider's keys and pointer session.
 * Renders a `<div>` element.
 */
export const ColorPickerChannelSlider: Parts<
  typeof colorPickerChannelSliderPrimitive,
  typeof colorPickerChannelSliderTags
>['Root'] = sliderParts.Root

/**
 * The thumb of a channel slider, placed from the channel's value. It holds the visually hidden
 * range input that takes focus and the keys.
 * Renders a `<div>` element.
 */
export const ColorPickerChannelSliderThumb: PartComponent<
  typeof colorPickerChannelSliderPrimitive,
  'thumb',
  ThumbProps
> = sliderParts.Thumb

/**
 * A ring that sets the hue by the angle around its center: 0° at the top, clockwise, the same in
 * right-to-left layouts.
 * Renders a `<div>` element.
 */
export const ColorPickerWheel: Parts<
  typeof colorPickerWheelPrimitive,
  typeof colorPickerWheelTags
>['Root'] = wheelParts.Root

/**
 * The thumb of the wheel, placed on the ring at the hue's angle. It holds the visually hidden
 * range input that takes focus and the keys.
 * Renders a `<div>` element.
 */
export const ColorPickerWheelThumb: Parts<
  typeof colorPickerWheelPrimitive,
  typeof colorPickerWheelTags
>['Thumb'] = wheelParts.Thumb

/**
 * A text input for the whole color in a format. The text is committed on Enter, on blur and on a
 * paste; empty text clears the color, and text that does not parse is restored on blur. Escape
 * restores edited text.
 * Renders an `<input>` element.
 */
export const ColorPickerInput: Parts<
  typeof colorPickerInputPrimitive,
  typeof colorPickerInputTags
>['Root'] = inputParts.Root

const REASON_MAP: Record<string, ColorPickerChangeReason> = {
  [REASONS.keyboard]: REASONS.keyboard,
  [REASONS.inputBlur]: REASONS.inputBlur,
  [REASONS.inputPaste]: REASONS.inputPaste,
}

// NumberField's Root renders its children only, as React's `render` returning a fragment.
const Children = /* @__PURE__ */ defineComponent({
  name: 'ColorPickerChannelInputChildren',
  setup(_props, { slots }) {
    return () => slots.default?.()
  },
})
const renderChildren = () => h(Children)

/**
 * A number input for one channel, with NumberField's keys and parsing, clamped to the channel's
 * range when it is committed. It submits nothing of its own.
 * Renders an `<input>` element.
 */
export const ColorPickerChannelInput = /* @__PURE__ */ defineComponent({
  name: 'ColorPickerChannelInput',
  inheritAttrs: false,
  props: {
    /** The channel the input shows and changes. */
    channel: { type: String as PropType<ColorChannel>, required: true },
    /** The step of the arrow keys. The channel's own by default. */
    step: { type: Number, default: undefined },
    /** The step with Shift and Page Up or Page Down. The channel's own by default. */
    largeStep: { type: Number, default: undefined },
    /** The step with Alt (or Meta). A tenth of the step by default. */
    smallStep: { type: Number, default: undefined },
    /**
     * The `Intl.NumberFormat` options of the number. Degrees for hue, percent for saturation,
     * brightness, lightness and alpha by default.
     */
    format: { type: Object as PropType<Intl.NumberFormatOptions>, default: undefined },
    render: { type: [Object, Function] as PropType<any>, default: undefined },
  },
  setup(props, { attrs, expose }) {
    const instance = useRootInstance()
    const model = useModel(instance)
    const actions = actionsOf(instance)
    provide(FieldKey, defaultFieldContext())
    provide(LabelableKey, defaultLabelableContext())

    let input: { $el?: unknown } | null = null
    expose({
      get $el() {
        return input?.$el ?? null
      },
    })

    const onValueChange = (next: number | null, details: NumberFieldChangeEventDetails) => {
      const reason = REASON_MAP[details.reason]
      // Typed text and a cleared input wait for the commit (blur), as Input's text does.
      if (next == null || reason === undefined) {
        return
      }
      const color = setColorPickerChannel(model.value, props.channel, next)
      if (
        !actions.setColor(
          color,
          createColorPickerPartDetails(reason, color, details.event, props.channel),
        )
      ) {
        details.cancel()
      }
    }
    const onValueCommitted = (next: number | null, details: NumberFieldCommitEventDetails) => {
      if (next != null) {
        actions.commit(REASON_MAP[details.reason] ?? REASONS.none, details.event)
      }
    }

    return () => {
      const current = model.value
      const state = getColorChannelState(current, props.channel, {
        step: props.step,
        largeStep: props.largeStep,
      })
      const named = attrs['aria-label'] != null || attrs['aria-labelledby'] != null
      return h(
        NumberFieldRoot as Component,
        {
          render: renderChildren,
          value: state.value,
          min: state.range.min,
          max: state.range.max,
          step: state.range.step,
          largeStep: state.range.largeStep,
          smallStep: props.smallStep ?? state.range.step / 10,
          format: props.format ?? getColorChannelFormatOptions(props.channel),
          locale: current.locale,
          disabled: current.disabled,
          readOnly: current.readOnly,
          onValueChange,
          onValueCommitted,
        },
        () =>
          h(NumberFieldInput as Component, {
            'aria-label': named ? undefined : current.labels[props.channel],
            ...attrs,
            render: props.render,
            ref: (value: any) => {
              input = value
            },
          }),
      )
    }
  },
})

/**
 * The color as text, in the Root's format or its own. It is plain text, not a live region. The
 * default slot is called with `(value, color)`.
 */
export const ColorPickerValue: Parts<typeof colorPickerPrimitive, typeof colorPickerTags>['Value'] =
  parts.Value

/**
 * A button that picks a color from the screen with the browser's EyeDropper API, keeping the
 * current alpha. Where the browser lacks the API it stays focusable with `aria-disabled`.
 * Renders a `<button>` element.
 */
export const ColorPickerEyeDropper: Parts<
  typeof colorPickerPrimitive,
  typeof colorPickerTags
>['EyeDropper'] = parts.EyeDropper

/** Positions the popup against the trigger. Renders a `<div>` element. */
export const ColorPickerPositioner = PopoverPositioner
/** A portal element that moves the popup to a different part of the DOM. */
export const ColorPickerPortal = PopoverPortal
/** A button that closes the popup. Renders a `<button>` element. */
export const ColorPickerClose = PopoverClose
/** An image of the picker's color (`ColorSwatch.Root` inside the picker). */
export const ColorPickerSwatch = ColorSwatchRoot

export const ColorPicker: {
  Root: typeof ColorPickerRoot
  Trigger: typeof ColorPickerTrigger
  Portal: typeof ColorPickerPortal
  Positioner: typeof ColorPickerPositioner
  Popup: typeof ColorPickerPopup
  Close: typeof ColorPickerClose
  Area: typeof ColorPickerArea
  AreaThumb: typeof ColorPickerAreaThumb
  ChannelSlider: typeof ColorPickerChannelSlider
  ChannelSliderThumb: typeof ColorPickerChannelSliderThumb
  Wheel: typeof ColorPickerWheel
  WheelThumb: typeof ColorPickerWheelThumb
  Input: typeof ColorPickerInput
  ChannelInput: typeof ColorPickerChannelInput
  Swatch: typeof ColorPickerSwatch
  Value: typeof ColorPickerValue
  EyeDropper: typeof ColorPickerEyeDropper
} = {
  Root: ColorPickerRoot,
  Trigger: ColorPickerTrigger,
  Portal: ColorPickerPortal,
  Positioner: ColorPickerPositioner,
  Popup: ColorPickerPopup,
  Close: ColorPickerClose,
  Area: ColorPickerArea,
  AreaThumb: ColorPickerAreaThumb,
  ChannelSlider: ColorPickerChannelSlider,
  ChannelSliderThumb: ColorPickerChannelSliderThumb,
  Wheel: ColorPickerWheel,
  WheelThumb: ColorPickerWheelThumb,
  Input: ColorPickerInput,
  ChannelInput: ColorPickerChannelInput,
  Swatch: ColorPickerSwatch,
  Value: ColorPickerValue,
  EyeDropper: ColorPickerEyeDropper,
}
