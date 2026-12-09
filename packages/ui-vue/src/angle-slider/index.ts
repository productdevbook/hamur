import { createTextVNode, h } from 'vue'
import type { Component, PropType, VNode } from 'vue'
import { REASONS, formatAngleSliderValue } from '@hamur/ui-core'
import type { ChangeEventDetails, FieldRootState } from '@hamur/ui-core'
import {
  angleSliderPrimitive,
  angleSliderTags,
  getAngleSliderValue,
} from '@hamur/ui-dom/angle-slider'
import type { AngleSliderApi, AngleSliderOptions } from '@hamur/ui-dom/angle-slider'
import { createParts, useOption } from '../primitive'
import type { PartLife, RootCapability } from '../primitive'
import { formControl, heldValue, withoutAttrs } from '../primitive-form'
import { useFormatLocale } from '../server'
import { assignRef } from '../style'

export interface AngleSliderRootState extends FieldRootState {
  /** The value in degrees. */
  value: number
  /** Whether the thumb is being dragged. */
  dragging: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
}
export type AngleSliderLabelState = AngleSliderRootState
export type AngleSliderControlState = AngleSliderRootState
export type AngleSliderIndicatorState = AngleSliderRootState
export type AngleSliderThumbState = AngleSliderRootState
export type AngleSliderValueState = AngleSliderRootState
export interface AngleSliderMarkerState extends AngleSliderRootState {
  /** Whether the marker is at the value. */
  active: boolean
  /** Whether the marker lies on the arc from 0 to the value. */
  filled: boolean
}

export type AngleSliderChangeEventReason =
  | typeof REASONS.inputChange
  | typeof REASONS.trackPress
  | typeof REASONS.drag
  | typeof REASONS.keyboard
  | typeof REASONS.none
export type AngleSliderChangeEventDetails = ChangeEventDetails<AngleSliderChangeEventReason>
export interface AngleSliderCommitEventDetails {
  reason: AngleSliderChangeEventReason
  event: Event
}

export const AngleSliderRootDataAttributes = {
  /** Present while the user is dragging. */
  dragging: 'data-dragging',
  /** Present when the angle slider is disabled. */
  disabled: 'data-disabled',
  /** Present when the angle slider is in a valid state (when wrapped in Field.Root). */
  valid: 'data-valid',
  /** Present when the angle slider is in an invalid state (when wrapped in Field.Root). */
  invalid: 'data-invalid',
  /** Present when the angle slider has been touched (when wrapped in Field.Root). */
  touched: 'data-touched',
  /** Present when the angle slider's value has changed (when wrapped in Field.Root). */
  dirty: 'data-dirty',
  /** Present when the angle slider is focused (when wrapped in Field.Root). */
  focused: 'data-focused',
} as const
export const AngleSliderRootCssVariables = {
  /** The value in degrees, inherited by every part. */
  angleSliderAngle: '--angle-slider-angle',
} as const
export const AngleSliderMarkerDataAttributes = {
  /** Present when the marker is at the value. */
  active: 'data-active',
  /** Present when the marker lies on the arc from 0 to the value. */
  filled: 'data-filled',
  ...AngleSliderRootDataAttributes,
} as const
export const AngleSliderMarkerCssVariables = {
  /** The marker's own value in degrees. */
  angleSliderMarkerAngle: '--angle-slider-marker-angle',
} as const

type InputRefProp =
  | ((input: HTMLInputElement | null) => void)
  | { current: HTMLInputElement | null }
type Handler = (event: Event) => void

const held = heldValue()

/**
 * A controlled value held until the parent has rendered (`heldValue`); the control is the thumb's
 * input, and the root's ref is its element (`$el`).
 */
const angleSliderControl: RootCapability = {
  ...formControl,
  props: {},
  before: held.before,
  setup(instance, props, attrs, _expose, update) {
    held.sync(props, update)
    return formControl.setup(instance, props, attrs, () => {})
  },
}

const INPUT_ATTRS = [
  'aria-label',
  'aria-labelledby',
  'aria-describedby',
  'aria-valuetext',
  'tabindex',
  'onKeydown',
  'onKeyDown',
  'onFocus',
  'onBlur',
]

const selectOptions = (_: unknown, options: unknown) => options as AngleSliderOptions
const selectValue = (state: unknown, options: unknown) =>
  getAngleSliderValue(state as never, options as AngleSliderOptions)

/** The input's listeners that are set: Vue calls a listener key whose value is `undefined`. */
const handlers = (keydown?: unknown, focus?: unknown, blur?: unknown) => ({
  ...(keydown ? { onKeydown: keydown } : {}),
  ...(focus ? { onFocus: focus } : {}),
  ...(blur ? { onBlur: blur } : {}),
})

const callAll = (handler: unknown, event: Event) => {
  for (const fn of ([] as Handler[]).concat(handler as never)) fn(event)
}

/** `aria-label`, `aria-labelledby` and `aria-describedby` are internal props of the input: it reads them from its attributes. */
const inputLife: PartLife = (_instance, props, attrs) => ({
  props: new Proxy(props, {
    get: (target, key) =>
      key === 'ariaLabel'
        ? attrs['aria-label']
        : key === 'ariaLabelledby'
          ? attrs['aria-labelledby']
          : key === 'ariaDescribedby'
            ? attrs['aria-describedby']
            : target[key as string],
  }),
})

const thumbLife: PartLife = (instance, props, attrs) => {
  // The blur and focus that restore `:focus-visible` are internal and skip the author's handlers.
  const guarded = (handler: unknown) =>
    handler === undefined
      ? undefined
      : (event: Event) => {
          if (!(instance.api as unknown as AngleSliderApi).isRestoringFocus()) {
            callAll(handler, event)
          }
        }
  const setInput = (input: { $el?: unknown } | null) =>
    assignRef(
      props.inputRef as InputRefProp | undefined,
      (input?.$el as HTMLInputElement | undefined) ?? null,
    )
  return {
    attrs: withoutAttrs(attrs, INPUT_ATTRS),
    children: (slot) => (slotProps) =>
      [
        ...(slot?.(slotProps) ?? []),
        h(parts.Input as Component, {
          'aria-label': attrs['aria-label'],
          'aria-valuetext': attrs['aria-valuetext'],
          'aria-labelledby': attrs['aria-labelledby'],
          'aria-describedby': attrs['aria-describedby'],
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
      ] as VNode[],
  }
}
thumbLife.props = {
  /** A function which returns a string value for the `aria-valuetext` attribute of the `input`. */
  getAriaValueText: {
    type: Function as PropType<((formattedValue: string, value: number) => string) | null>,
    default: undefined,
  },
  /** A ref to access the nested input element. */
  inputRef: { type: [Object, Function] as PropType<InputRefProp>, default: undefined },
  /** Optional tab index attribute forwarded to the `input`. */
  tabIndex: Number,
}

const valueLife: PartLife = (instance) => {
  const options = useOption(instance, selectOptions)
  const value = useOption(instance, selectValue)
  const locale = useFormatLocale(() => options.value.locale)
  return {
    // The default slot is called with `(formattedValue, value)`, as the mirror's function child.
    children: (slot) => () => {
      const text = formatAngleSliderValue(value.value, locale.value, options.value.format)
      return slot
        ? (slot as unknown as (...args: unknown[]) => VNode[])(text, value.value)
        : [createTextVNode(text)]
    },
  }
}

const parts = createParts(angleSliderPrimitive, angleSliderTags, angleSliderControl, {
  // The label's id is derived from the root's; an `id` from the author is ignored.
  label: (_instance, _props, attrs) => ({ attrs: withoutAttrs(attrs, ['id']) }),
  value: valueLife,
  thumb: thumbLife,
  input: inputLife,
})

/**
 * Groups all parts of the angle slider: one value in degrees, 0 at the top and clockwise,
 * wrapping at a full turn.
 * Renders a `<div>` element.
 */
export const AngleSliderRoot = parts.Root

/**
 * An accessible label that names the angle slider's input and group.
 * Renders a `<div>` element.
 */
export const AngleSliderLabel = parts.Label

/**
 * The circle that takes presses and drags: the value follows the pointer's angle around its
 * center.
 * Renders a `<div>` element.
 */
export const AngleSliderControl = parts.Control

/**
 * A layer the size of its box turned to the value, so a needle drawn at its top points at the
 * value.
 * Renders a `<div>` element.
 */
export const AngleSliderIndicator = parts.Indicator

/**
 * A decorative mark on the circle at its own value, hidden from assistive technology.
 * Renders a `<div>` element.
 */
export const AngleSliderMarker = parts.Marker

/**
 * The thumb on the circle at the value. It holds the visually hidden `<input type="range">` that
 * takes focus and the keys.
 * Renders a `<div>` element and a nested `<input type="range">`.
 */
export const AngleSliderThumb = parts.Thumb

/**
 * Displays the value as text: "90°" by default.
 * Renders an `<output>` element. The default slot is called with `(formattedValue, value)`, as the
 * mirror's function child.
 */
export const AngleSliderValue = parts.Value

export const AngleSlider = {
  Root: AngleSliderRoot,
  Label: AngleSliderLabel,
  Control: AngleSliderControl,
  Indicator: AngleSliderIndicator,
  Marker: AngleSliderMarker,
  Thumb: AngleSliderThumb,
  Value: AngleSliderValue,
}
