import { computed, createTextVNode, h, useId } from 'vue'
import type { Component, PropType, VNode } from 'vue'
import { REASONS } from '@hamur/ui-core'
import type { ChangeEventDetails, FieldRootState } from '@hamur/ui-core'
import { sliderThumbPrehydrationScript } from '@hamur/ui-dom'
import {
  getSliderThumbIndex,
  getSliderValueText,
  getSliderViewValues,
  sliderPrimitive,
  sliderTags,
} from '@hamur/ui-dom/slider'
import type { SliderApi, SliderOptions, SliderView } from '@hamur/ui-dom/slider'
import { useDirection } from '../direction-provider'
import { createParts, useOption } from '../primitive'
import type { PartLife, RootCapability } from '../primitive'
import { formControl, heldValue } from '../primitive-form'
import { usePrehydrationScript } from '../prehydration'
import { useFormatLocale, useIsHydrating } from '../server'
import { assignRef } from '../style'

type Orientation = 'horizontal' | 'vertical'

export interface SliderRootState extends FieldRootState {
  /** The index of the active thumb. */
  activeThumbIndex: number
  /** Whether the component should ignore user interaction. */
  disabled: boolean
  /** Whether the thumb is currently being dragged. */
  dragging: boolean
  /** The maximum value. */
  max: number
  /** The minimum value. */
  min: number
  /** The minimum steps between values in a range slider. */
  minStepsBetweenValues: number
  /** The component orientation. */
  orientation: Orientation
  /** The step increment of the slider when incrementing or decrementing. */
  step: number
  /** The raw number value of the slider. */
  values: readonly number[]
}

export type SliderChangeEventReason =
  | typeof REASONS.inputChange
  | typeof REASONS.trackPress
  | typeof REASONS.drag
  | typeof REASONS.keyboard
  | typeof REASONS.none

export type SliderChangeEventDetails = ChangeEventDetails<SliderChangeEventReason> & {
  /** The index of the active thumb at the time of the change. */
  activeThumbIndex: number
}

export interface SliderCommitEventDetails {
  reason: SliderChangeEventReason
  event: Event
}

export const SliderRootDataAttributes = {
  /** Present while the user is dragging. */
  dragging: 'data-dragging',
  /** Indicates the orientation of the slider. */
  orientation: 'data-orientation',
  /** Present when the slider is disabled. */
  disabled: 'data-disabled',
  /** Present when the slider is in a valid state (when wrapped in Field.Root). */
  valid: 'data-valid',
  /** Present when the slider is in an invalid state (when wrapped in Field.Root). */
  invalid: 'data-invalid',
  /** Present when the slider has been touched (when wrapped in Field.Root). */
  touched: 'data-touched',
  /** Present when the slider's value has changed (when wrapped in Field.Root). */
  dirty: 'data-dirty',
  /** Present when the slider is focused (when wrapped in Field.Root). */
  focused: 'data-focused',
} as const

export const SliderRootCssVars = {
  /** The first value as a percentage of `min` to `max`, inherited by every part. `0%` with one value. */
  rangeStart: '--slider-range-start',
  /** The last value as a percentage of `min` to `max`, measured from `min` and inherited by every part. */
  rangeEnd: '--slider-range-end',
} as const

const held = heldValue()

/**
 * The root's direction, and a controlled value held until the parent has rendered (`heldValue`).
 * The control is the thumbs' input; the root's ref is its element (`$el`).
 */
const sliderControl: RootCapability = {
  ...formControl,
  props: {},
  before(props, attrs, changes) {
    const direction = useDirection()
    const renderer = computed(() => ({ rtl: direction.value === 'rtl' }))
    const hold = held.before(props, attrs, changes)
    return () => ({ ...hold(), renderer: renderer.value })
  },
  setup(instance, props, attrs, _expose, update) {
    held.sync(props, update)
    return formControl.setup(instance, props, attrs, () => {})
  },
}

type InputRefProp =
  | ((input: HTMLInputElement | null) => void)
  | { current: HTMLInputElement | null }
type Handler = (event: Event) => void

const INPUT_ATTRS =
  /^(aria-(label|labelledby|describedby|valuetext)|tabindex|on(keydown|focus|blur))$/i

const selectOptions = (_: unknown, options: unknown) => options as SliderOptions
const selectValues = (state: unknown, options: unknown) =>
  getSliderViewValues(state as SliderView, options as SliderOptions).values

/** The attributes with `over`'s values written over them, a key whose value is `undefined` removed. */
function overlay(attrs: Record<string, unknown>, over: () => Record<string, unknown>) {
  return new Proxy(attrs, {
    get: (target, key) => {
      const o = over()
      return key in o ? o[key as string] : target[key as string]
    },
    has: (target, key) => {
      const o = over()
      return key in o ? o[key as string] !== undefined : key in target
    },
    ownKeys: (target) => {
      const o = over()
      return [...new Set([...Reflect.ownKeys(target), ...Object.keys(o)])].filter(
        (key) => !(key in o) || o[key as string] !== undefined,
      )
    },
    getOwnPropertyDescriptor: (target, key) => {
      const o = over()
      if (!(key in o)) return Reflect.getOwnPropertyDescriptor(target, key)
      return o[key as string] === undefined
        ? undefined
        : { value: o[key as string], enumerable: true, configurable: true, writable: true }
    },
  })
}

/**
 * `'style'` while the server markup of an `edge` slider hydrates: the pre-hydration script has
 * moved the thumbs and the indicator, which Vue would report as a style mismatch.
 */
function allowStyleMismatch(instance: Parameters<PartLife>[0]) {
  const hydrating = useIsHydrating()
  const options = useOption(instance, selectOptions)
  return () => (hydrating.value && options.value.thumbAlignment === 'edge' ? 'style' : undefined)
}

/** The input's listeners that are set: Vue calls a listener key whose value is `undefined`. */
const handlers = (keydown?: unknown, focus?: unknown, blur?: unknown) => ({
  ...(keydown ? { onKeydown: keydown } : {}),
  ...(focus ? { onFocus: focus } : {}),
  ...(blur ? { onBlur: blur } : {}),
})

const callAll = (handler: unknown, event: Event) => {
  for (const fn of ([] as Handler[]).concat(handler as never)) fn(event)
}

const thumbLife: PartLife = (instance, props, attrs) => {
  const generated = useId()
  const allow = allowStyleMismatch(instance)
  const script = usePrehydrationScript(sliderThumbPrehydrationScript)
  const key = () => (props.index as number | undefined) ?? generated
  // The blur and focus that restore `:focus-visible` are internal and skip the author's handlers.
  const guarded = (handler: unknown) =>
    handler === undefined
      ? undefined
      : (event: Event) => {
          if (!(instance.api as unknown as SliderApi).isRestoringFocus(key())) {
            callAll(handler, event)
          }
        }
  const setInput = (input: { $el?: unknown } | null) =>
    assignRef(
      props.inputRef as InputRefProp | undefined,
      (input?.$el as HTMLInputElement | undefined) ?? null,
    )
  return {
    props: new Proxy(props, {
      get: (target, name: string) => (name === 'partKey' ? key() : target[name]),
    }),
    attrs: overlay(attrs, () => ({
      ...Object.fromEntries(
        Object.keys(attrs)
          .filter((name) => INPUT_ATTRS.test(name))
          .map((name) => [name, undefined]),
      ),
      'data-allow-mismatch': allow(),
    })),
    children: (slot) => (slotProps) => {
      const options = instance.options as SliderOptions
      const state = instance.state as SliderView
      const index = props.index as number | undefined
      const last =
        getSliderThumbIndex(state, options, { key: key(), index }) ===
        getSliderViewValues(state, options).values.length - 1
      return [
        ...(slot?.(slotProps) ?? []),
        h(parts.Input as Component, {
          partKey: key(),
          index,
          disabled: props.disabled,
          'aria-label': attrs['aria-label'],
          'aria-valuetext': attrs['aria-valuetext'],
          'aria-labelledby': attrs['aria-labelledby'],
          'aria-describedby': attrs['aria-describedby'],
          getAriaLabel: props.getAriaLabel,
          getAriaValueText: props.getAriaValueText,
          tabindex: (props.tabIndex as number | undefined) ?? attrs.tabindex,
          ...handlers(
            attrs.onKeydown ?? attrs.onKeyDown,
            guarded(attrs.onFocus),
            guarded(attrs.onBlur),
          ),
          // A range input reports a changing value as `input`; its `change` waits for the release.
          onInput: (event: Event) => event.target?.dispatchEvent(new Event('change')),
          ref: setInput,
        }),
        ...(last && options.thumbAlignment === 'edge' ? [script()] : []),
      ] as VNode[]
    },
  }
}
thumbLife.props = {
  /** A function which returns a string value for the `aria-label` attribute of the `input`. */
  getAriaLabel: {
    type: Function as PropType<((index: number) => string) | null>,
    default: undefined,
  },
  /** A function which returns a string value for the `aria-valuetext` attribute of the `input`. */
  getAriaValueText: {
    type: Function as PropType<
      ((formattedValue: string, value: number, index: number) => string) | null
    >,
    default: undefined,
  },
  /** A ref to access the nested input element. */
  inputRef: { type: [Object, Function] as PropType<InputRefProp>, default: undefined },
  /** Optional tab index attribute forwarded to the `input`. */
  tabIndex: Number,
}

const valueLife: PartLife = (instance) => {
  const options = useOption(instance, selectOptions)
  const values = useOption(instance, selectValues)
  const locale = useFormatLocale(() => options.value.locale)
  return {
    // The default slot is called with `(formattedValues, values)`, as upstream's function child.
    children: (slot) => () => {
      const { formatted, text } = getSliderValueText(
        values.value,
        locale.value,
        options.value.format,
      )
      return slot
        ? (slot as unknown as (...args: unknown[]) => VNode[])(formatted, values.value)
        : [createTextVNode(text)]
    },
  }
}

const parts = createParts(sliderPrimitive, sliderTags, sliderControl, {
  // The label's id is derived from the root's; an `id` from the author is ignored.
  label: (_instance, _props, attrs) => ({ attrs: overlay(attrs, () => ({ id: undefined })) }),
  indicator: (instance, _props, attrs) => {
    const allow = allowStyleMismatch(instance)
    return { attrs: overlay(attrs, () => ({ 'data-allow-mismatch': allow() })) }
  },
  value: valueLife,
  thumb: thumbLife,
})

/** Groups all parts of the slider. Renders a `<div>` element. */
export const SliderRoot = parts.Root

/**
 * An accessible label that is automatically associated with the slider thumbs.
 * Renders a `<div>` element.
 */
export const SliderLabel = parts.Label

/**
 * Displays the current value of the slider as text.
 * Renders an `<output>` element. The default slot is called with `(formattedValues, values)`, as
 * upstream's function child.
 */
export const SliderValue = parts.Value

/** The clickable, interactive part of the slider. Renders a `<div>` element. */
export const SliderControl = parts.Control

/** Contains the slider indicator and represents the entire range of the slider. */
export const SliderTrack = parts.Track

/** Visualizes the current value of the slider. Renders a `<div>` element. */
export const SliderIndicator = parts.Indicator

/**
 * The draggable part of the slider at the tip of the indicator.
 * Renders a `<div>` element and a nested `<input type="range">`.
 */
export const SliderThumb = parts.Thumb

export const Slider = {
  Root: SliderRoot,
  Label: SliderLabel,
  Value: SliderValue,
  Control: SliderControl,
  Track: SliderTrack,
  Thumb: SliderThumb,
  Indicator: SliderIndicator,
}
