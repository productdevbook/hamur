import { h } from 'vue'
import type { Component, PropType, VNode } from 'vue'
import type { ChangeEventDetails, REASONS } from '@hamur/ui-core'
import { imageComparePrimitive, imageCompareTags } from '@hamur/ui-dom/image-compare'
import type { ImageCompareApi } from '@hamur/ui-dom/image-compare'
import { useDirection } from '../direction'
import { createParts } from '../primitive'
import type { PartLife, RootCapability } from '../primitive'
import { heldValue, withoutAttrs } from '../primitive-form'
import { assignRef } from '../style'

export interface ImageCompareRootState {
  /** The share in percent of the Before layer that shows. */
  value: number
  /** The axis the divider moves along. */
  orientation: 'horizontal' | 'vertical'
  /** Whether the divider is being dragged. */
  dragging: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
}
export type ImageCompareBeforeState = ImageCompareRootState
export type ImageCompareAfterState = ImageCompareRootState
export type ImageCompareDividerState = ImageCompareRootState
export type ImageCompareHandleState = ImageCompareRootState

export type ImageCompareChangeEventReason =
  | typeof REASONS.inputChange
  | typeof REASONS.trackPress
  | typeof REASONS.drag
  | typeof REASONS.keyboard
  | typeof REASONS.pointer
  | typeof REASONS.none
export type ImageCompareChangeEventDetails = ChangeEventDetails<ImageCompareChangeEventReason>
export interface ImageCompareCommitEventDetails {
  reason: ImageCompareChangeEventReason
  event: Event
}

type InputRefProp =
  | ((input: HTMLInputElement | null) => void)
  | { current: HTMLInputElement | null }
type Handler = (event: Event) => void

const held = heldValue()

/** A controlled value held until the parent has rendered (`heldValue`), and the text direction. */
const imageCompareRoot: RootCapability = {
  props: {},
  before(props, attrs, changes) {
    const direction = useDirection()
    const value = held.before(props, attrs, changes)
    return () => ({ ...value(), direction: direction.value })
  },
  setup(_instance, props, _attrs, _expose, update) {
    held.sync(props, update)
    return { attrs: (rest) => rest, after: () => [] }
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

const handleLife: PartLife = (instance, props, attrs) => {
  // The blur and focus that restore `:focus-visible` are internal and skip the author's handlers.
  const guarded = (handler: unknown) =>
    handler === undefined
      ? undefined
      : (event: Event) => {
          if (!(instance.api as unknown as ImageCompareApi).isRestoringFocus()) {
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
handleLife.props = {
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

const parts = createParts(imageComparePrimitive, imageCompareTags, imageCompareRoot, {
  handle: handleLife,
  input: inputLife,
})

/**
 * Groups all parts of the comparison: two layers stacked in one cell, and a divider the user moves
 * across them. A press or a drag anywhere on it moves the divider.
 * Renders a `<div>` element.
 */
export const ImageCompareRoot = parts.Root

/**
 * The first layer, shown from the start edge up to the position.
 * Renders a `<div>` element.
 */
export const ImageCompareBefore = parts.Before

/**
 * The second layer, shown from the position to the end edge.
 * Renders a `<div>` element.
 */
export const ImageCompareAfter = parts.After

/**
 * The line at the position, across the comparison, hidden from assistive technology.
 * Renders a `<div>` element.
 */
export const ImageCompareDivider = parts.Divider

/**
 * The grip at the position. It holds the visually hidden `<input type="range">` that takes
 * focus and the keys.
 * Renders a `<div>` element and a nested `<input type="range">`.
 */
export const ImageCompareHandle = parts.Handle

export const ImageCompare = {
  Root: ImageCompareRoot,
  Before: ImageCompareBefore,
  After: ImageCompareAfter,
  Divider: ImageCompareDivider,
  Handle: ImageCompareHandle,
}
