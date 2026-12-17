import { createComponent, createEffect, createRenderEffect, omit, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type {
  ActionDetails,
  ChangeEventDetails as CoreChangeEventDetails,
  FieldRootState,
  RatingActionState,
  RatingChangeReason,
  RatingLabels,
  RatingPreviewChangeReason,
} from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { RatingFieldLink, ratingPrimitive, ratingTags } from '@hamur/ui-dom/rating'
import { fieldStateOf } from '@hamur/ui-dom/primitive/fieldControl'
import type { PartProps } from '../internals/Element'
import { useDirection } from '../internals/direction'
import { useFieldContext, useFormContext, useLabelableContext } from '../internals/field'
import { useBaseUiId } from '../internals/ids'
import { createParts, usePart, useSelect } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'
import { getHiddenInputType } from '../internals/popups/valuePopup'
import { useFormatLocale } from '../internals/range'
import type { RefInput } from '../internals/refs'
import { useFieldsetContext } from '../fieldset/context'

function HiddenInput(props: { instance: AnyInstance; inputRef: RefInput<HTMLInputElement> }) {
  const field = useFieldContext()
  const options = props.instance.options as { name?: string; required: boolean }
  return usePart(
    props.instance,
    'input',
    {
      get type() {
        return getHiddenInputType(
          field.provided,
          field.name ?? options.name,
          undefined,
          options.required,
          props.inputRef,
        )
      },
      ref: [
        (element: HTMLInputElement) => {
          field.validation.inputRef.current = element
        },
        props.inputRef,
      ],
    },
    ratingTags.input,
  )
}

/** The Rating is its Field's control: the link registers it once the value settled. */
const groupField: RootCapability = (instance, options, props) => {
  const field = useFieldContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const fieldset = useFieldsetContext()
  const id = useBaseUiId(() => props.id)
  const value = useSelect(instance, (state) => state.value)
  const link = new RatingFieldLink(instance)
  const input = {
    field,
    form,
    labelable,
    scope: undefined,
    get id() {
      return id()
    },
    get legendId() {
      return fieldset?.legendId
    },
  }
  const describedBy = () => labelable.getDescriptionProps({})['aria-describedby']
  const write = () => untrack(() => link.write(input))
  write()
  createRenderEffect(
    () =>
      [
        fieldStateOf(field, id(), undefined),
        labelable.labelId,
        describedBy(),
        fieldset?.legendId,
      ] as const,
    write,
    { defer: true },
  )
  createEffect(
    () =>
      [
        id(),
        value(),
        options.disabled,
        options.name,
        field.name,
        field.disabled,
        labelable.labelId,
        describedBy(),
        fieldset?.legendId,
      ] as const,
    () => untrack(() => link.sync(input)),
  )
  return {
    props: omit(props, 'inputRef'),
    after: () => createComponent(HiddenInput, { instance, inputRef: options.inputRef }),
  }
}

export const parts = createParts(ratingPrimitive, ratingTags, groupField, (props) => {
  const direction = useDirection()
  // The names' numbers are formatted in en-US while hydrating when no locale is given.
  const locale = useFormatLocale(() => props.locale)
  return () => ({ direction: direction(), locale: locale() })
})

/**
 * Groups the stars of a rating: a radio group with one radio per star, and the hidden input that
 * submits the value.
 * Renders a `<div>` element and a hidden `<input>` beside it.
 *
 * Documentation: [Base UI Rating](https://base-ui.com/react/components/rating)
 */
export function RatingRoot(props: RatingRootProps): JSX.Element {
  return createComponent(parts.Root, props as never)
}

export interface RatingRootState extends FieldRootState, RatingActionState {
  /**
   * Whether the user should be unable to change the rating.
   */
  readOnly: boolean
  /**
   * Whether the user must choose a rating before submitting a form.
   */
  required: boolean
  /**
   * Whether a hover preview is shown.
   */
  previewing: boolean
}

export type RatingRootChangeEventReason = RatingChangeReason
export type RatingRootChangeEventDetails = CoreChangeEventDetails<RatingRootChangeEventReason>
export type RatingRootPreviewChangeEventReason = RatingPreviewChangeReason
export type RatingRootPreviewChangeEventDetails =
  CoreChangeEventDetails<RatingRootPreviewChangeEventReason>

export interface RatingRootProps
  extends
    PartProps<RatingRootState>,
    Omit<
      JSX.HTMLAttributes<HTMLDivElement>,
      'onChange' | 'class' | 'style' | 'ref' | 'children' | 'id' | 'defaultValue' | 'value' | 'form'
    > {
  /**
   * The rating, a multiple of `step` from `min` to `max`, or `null` for no rating. Use when
   * controlled. A value off the grid is shown rounded to the nearest one.
   */
  value?: number | null | undefined
  /**
   * The rating when the component is initially rendered. Use when uncontrolled.
   * @default null
   */
  defaultValue?: number | null | undefined
  /**
   * Event handler called when the rating changes. It runs only when the value differs.
   */
  onValueChange?:
    | ((value: number | null, eventDetails: RatingRootChangeEventDetails) => void)
    | undefined
  /**
   * An async function run after `onValueChange` with the new value and its details, which carry a
   * `signal`. While its promise is pending, the rating shows the new value and has `data-pending`;
   * when it rejects, the rating shows the last confirmed value again.
   */
  valueChangeAction?:
    | ((value: number | null, eventDetails: ActionDetails<RatingRootChangeEventDetails>) => unknown)
    | undefined
  /**
   * Called with the reason when `valueChangeAction` fails.
   * Without it, the error is reported with `reportError`.
   */
  onActionError?: ((error: unknown, eventDetails: RatingRootChangeEventDetails) => void) | undefined
  /**
   * Event handler called when the hover preview changes: the value under a mouse or pen pointer,
   * or `null` when the preview ends.
   */
  onPreviewValueChange?:
    | ((value: number | null, eventDetails: RatingRootPreviewChangeEventDetails) => void)
    | undefined
  /**
   * The number of stars.
   * @default 5
   */
  max?: number | undefined
  /**
   * The smallest change: `1 / n` for an integer `n` from 1 to 10 (1, 0.5, 0.25, 0.2, 0.1).
   * Another value is rounded to the nearest of these.
   * @default 1
   */
  step?: number | undefined
  /**
   * The smallest value that can be set. When not given, it is `step`.
   */
  min?: number | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to change the rating. The stars stay focusable and the
   * value is submitted.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Whether the user must choose a rating before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /**
   * Whether pressing the checked star, or Space on it, clears the rating. The 0 key clears too.
   * @default false
   */
  allowClear?: boolean | undefined
  /**
   * Whether a mouse or pen hovering the stars previews the value under the pointer.
   * @default true
   */
  previewOnHover?: boolean | undefined
  /**
   * Whether the arrow keys wrap from the last value to the first and back.
   * @default false
   */
  loopFocus?: boolean | undefined
  /**
   * The layout of the stars, set as `aria-orientation`. Up and Down change the rating in both
   * orientations; Left and Right only when horizontal.
   * @default 'horizontal'
   */
  orientation?: 'horizontal' | 'vertical' | undefined
  /**
   * The texts, in English by default. `{value}` and `{max}` are replaced, formatted with
   * `locale`.
   */
  labels?: Partial<RatingLabels> | undefined
  /**
   * The locale used by `Intl.NumberFormat` when formatting the numbers of the names.
   * Defaults to the user's runtime locale.
   */
  locale?: Intl.LocalesArgument | undefined
  /**
   * Identifies the field when a form is submitted.
   */
  name?: string | undefined
  /**
   * Identifies the form that owns the hidden input.
   * Useful when the rating is rendered outside the form.
   */
  form?: string | undefined
  /**
   * A ref to access the hidden input element.
   */
  inputRef?: RefInput<HTMLInputElement>
  id?: string | undefined
}

export namespace RatingRoot {
  export type State = RatingRootState
  export type Props = RatingRootProps
  export type ChangeEventReason = RatingRootChangeEventReason
  export type ChangeEventDetails = RatingRootChangeEventDetails
  export type PreviewChangeEventReason = RatingRootPreviewChangeEventReason
  export type PreviewChangeEventDetails = RatingRootPreviewChangeEventDetails
  export type Labels = RatingLabels
}
