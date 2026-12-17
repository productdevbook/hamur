import { Fragment, Text, createTextVNode, onMounted, onUpdated, shallowRef } from 'vue'
import type { VNode } from 'vue'
import { getRatingValueText } from '@hamur/ui-core'
import type {
  ChangeEventDetails,
  FieldRootState,
  RatingActionState,
  RatingChangeReason,
  RatingFill,
  RatingLabels,
  RatingPreviewChangeReason,
} from '@hamur/ui-core'
import {
  RatingFieldLink,
  isRatingClearNamed,
  ratingModel,
  ratingPrimitive,
  ratingTags,
} from '@hamur/ui-dom/rating'
import { useDirection } from '../direction-provider'
import { useFieldContext } from '../internals'
import { createParts, useOption } from '../primitive'
import type { PartLife, RootCapability } from '../primitive'
import { formControl, groupControl, useHiddenInput } from '../primitive-form'
import { useFormatLocale } from '../server'
import { getHiddenInputType } from '../valuePopup'

export interface RatingRootState extends FieldRootState, RatingActionState {
  /** Whether the user should be unable to change the rating. */
  readOnly: boolean
  /** Whether the user must choose a rating before submitting a form. */
  required: boolean
  /** Whether a hover preview is shown. */
  previewing: boolean
}
export interface RatingItemState extends RatingRootState {
  /** Whether the rating's value is in this star. */
  checked: boolean
  /** Whether the star cannot be chosen: it or the rating is disabled, or it is below `min`. */
  disabled: boolean
  /** How much of the star the shown value (the preview, else the value) fills. */
  fill: RatingFill
}
export interface RatingClearState extends RatingActionState {
  /** Whether there is no rating to clear, or the rating is disabled or read-only. */
  disabled: boolean
}
export interface RatingValueState extends RatingActionState {
  /** Whether a hover preview is shown. */
  previewing: boolean
}

export type RatingRootChangeEventReason = RatingChangeReason
export type RatingRootChangeEventDetails = ChangeEventDetails<RatingRootChangeEventReason>
export type RatingRootPreviewChangeEventReason = RatingPreviewChangeReason
export type RatingRootPreviewChangeEventDetails =
  ChangeEventDetails<RatingRootPreviewChangeEventReason>
export type RatingRootLabels = RatingLabels

export const RatingRootDataAttributes = {
  disabled: 'data-disabled',
  readonly: 'data-readonly',
  required: 'data-required',
  previewing: 'data-previewing',
  pending: 'data-pending',
  valid: 'data-valid',
  invalid: 'data-invalid',
  touched: 'data-touched',
  dirty: 'data-dirty',
  filled: 'data-filled',
  focused: 'data-focused',
} as const
export const RatingItemDataAttributes = {
  checked: 'data-checked',
  unchecked: 'data-unchecked',
  fill: 'data-fill',
  disabled: 'data-disabled',
  readonly: 'data-readonly',
  required: 'data-required',
  previewing: 'data-previewing',
  pending: 'data-pending',
  valid: 'data-valid',
  invalid: 'data-invalid',
  touched: 'data-touched',
  dirty: 'data-dirty',
  filled: 'data-filled',
  focused: 'data-focused',
} as const
export const RatingItemCssVariables = { ratingItemFill: '--rating-item-fill' } as const
export const RatingClearDataAttributes = {
  disabled: 'data-disabled',
  pending: 'data-pending',
} as const
export const RatingValueDataAttributes = {
  previewing: 'data-previewing',
  pending: 'data-pending',
} as const

/** A part's default slot, given the state's fields as the arguments of its scope as well as `state`. */
const withState = (slot: ((slot: any) => VNode[]) | undefined) =>
  slot && (({ state }: { state: object }) => slot({ ...state, state }))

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

/** The Root is a radio group that is its Field's control, with the hidden input after it. */
const group = groupControl(RatingFieldLink, { legend: true, scoped: false })
const ratingRoot: RootCapability = {
  props: { inputRef: formControl.props.inputRef },
  late: true,
  before(props) {
    const direction = useDirection()
    // The names' numbers are formatted in en-US while hydrating when no locale is given.
    const locale = useFormatLocale(() => props.locale as Intl.LocalesArgument | undefined)
    return () => ({ direction: direction.value, locale: locale.value })
  },
  setup(instance, props, attrs, expose, sync) {
    const control = group.setup(instance, props, attrs, expose, sync)
    const field = useFieldContext()
    const hidden = useHiddenInput(instance, field.validation, () => props.inputRef as never)
    let root: Element | undefined
    // The Root renders a Fragment with the hidden input, so `$el` is the group.
    expose({
      get $el() {
        return root ?? null
      },
    })
    return {
      ...control,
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

/** `aria-label` and `aria-labelledby` are internal props of the star: the part reads them from the author's attributes. */
const itemLife: PartLife = (_instance, props, attrs) => ({
  props: new Proxy(props, {
    get: (target, key) =>
      key === 'ariaLabel'
        ? attrs['aria-label']
        : key === 'ariaLabelledby'
          ? attrs['aria-labelledby']
          : target[key as string],
  }),
  children: withState,
})

/**
 * Whether the author names Clear: `aria-label`, `aria-labelledby` or its text. The server render
 * and the hydration read the slot's text; once mounted, the rendered text counts, so a
 * component's text is read as well.
 */
const clearLife: PartLife = (_instance, props, attrs, element) => {
  const rendered = shallowRef<string | null>(null)
  const read = () => {
    rendered.value = element()?.textContent ?? ''
  }
  onMounted(read)
  onUpdated(read)
  let named = false
  return {
    props: new Proxy(props, {
      get: (target, key) => (key === 'named' ? named : target[key as string]),
    }),
    children(slot) {
      named = isRatingClearNamed({
        label: attrs['aria-label'] as string | undefined,
        labelledBy: attrs['aria-labelledby'] as string | undefined,
        text: rendered.value ?? getVNodeText(slot?.({ state: {} })),
      })
      return withState(slot)
    },
  }
}

/** The default slot is called with the value and the hover preview; the default text is the shown value. */
const valueLife: PartLife = (instance) => {
  const model = useOption(instance, ratingModel)
  return {
    children: (slot) => () =>
      slot
        ? (slot as unknown as (value: number | null, preview: number | null) => VNode[])(
            model.value.value,
            model.value.previewValue,
          )
        : [createTextVNode(getRatingValueText(model.value))],
  }
}

const parts = createParts(ratingPrimitive, ratingTags, ratingRoot, {
  item: itemLife,
  clear: clearLife,
  value: valueLife,
})

/**
 * Groups the stars of a rating: a radio group with one radio per star, and the hidden input that
 * submits the value. Renders a `<div>` element and a hidden `<input>` beside it.
 */
export const RatingRoot = parts.Root

/**
 * One star of the rating: a radio whose name carries its value ("3 stars"), or the exact value on
 * the checked star ("2.5 stars"). Renders a `<span>` element.
 */
export const RatingItem = parts.Item

/**
 * Clears the rating. Place it after `Rating.Root`'s stars, outside the group: a Tab stop inside a
 * radio group is skipped by arrow key users. Renders a `<button>` element.
 */
export const RatingClear = parts.Clear

/**
 * The shown rating as visual text: "3 out of 5", or what its default slot renders, called with the
 * value and the hover preview. Hidden from assistive technology, since the stars' names carry the
 * value. Renders a `<span>` element.
 */
export const RatingValue = parts.Value

export const Rating = {
  Root: RatingRoot,
  Item: RatingItem,
  Clear: RatingClear,
  Value: RatingValue,
}
