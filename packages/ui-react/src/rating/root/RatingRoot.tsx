'use client'
import * as React from 'react'
import type { RatingChangeReason, RatingLabels, RatingPreviewChangeReason } from '@hamur/ui-core'
import { setActionScope } from '@hamur/ui-core/action'
import type { ActionDetails } from '@hamur/ui-core/action'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { RatingFieldLink, ratingPrimitive, ratingTags } from '@hamur/ui-dom/rating'
import { useMergedRefs } from '@hamur/ui-utils/useMergedRefs'
import type { BaseUIComponentProps, Orientation } from '../../internals/types'
import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails'
import {
  createParts,
  holdWrites,
  memo,
  rootId,
  usePart,
  useSelect,
} from '../../internals/primitive'
import type { RootCapability } from '../../internals/primitive'
import { useDirection } from '../../internals/direction-context/DirectionContext'
import { useFieldRootContext } from '../../internals/field-root-context/FieldRootContext'
import { useFieldsetRootContext } from '../../fieldset/root/FieldsetRootContext'
import { useFormContext } from '../../internals/form-context/FormContext'
import { useLabelableContext } from '../../internals/labelable-provider/LabelableContext'
import { getHiddenInputType } from '../../internals/getHiddenInputType'
import { NOOP } from '../../internals/noop'
import { useFormatLocale } from '../../utils/useFormatLocale'
import type { FieldRootState } from '../../field/root/FieldRoot'

// An action prop runs in a Transition, as React's `*Action` props do (decision 210, row 18).
setActionScope(React.startTransition)

const linkOf = memo((instance: AnyInstance) => new RatingFieldLink(instance))
const selectValue = (state: { value: unknown }) => state.value

function HiddenInput(props: {
  instance: AnyInstance
  inputRef: React.Ref<HTMLInputElement> | undefined
}) {
  const { validation, setValidityData } = useFieldRootContext()
  const ref = useMergedRefs(props.inputRef, validation.inputRef)
  const { name, required } = props.instance.options as { name?: string; required: boolean }
  const type = getHiddenInputType(
    setValidityData !== NOOP,
    name,
    undefined,
    required,
    props.inputRef,
  )
  return usePart(
    props.instance,
    'input',
    { ref, type, onChange: NOOP, suppressHydrationWarning: true },
    'input',
  )
}

const groupField: RootCapability = (instance, _options, props) => {
  const { inputRef, ...rest } = props
  const field = useFieldRootContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const fieldset = useFieldsetRootContext(true)
  const value = useSelect(instance, selectValue)
  const link = linkOf(instance)
  const input = {
    id: (rest.id as string | undefined) ?? `base-ui-${rootId(instance)}`,
    field,
    form,
    labelable,
    scope: undefined,
    legendId: fieldset?.legendId,
  }
  holdWrites(instance, () => link.write(input))
  return {
    props: rest,
    after: <HiddenInput instance={instance} inputRef={inputRef as React.Ref<HTMLInputElement>} />,
    commit: () => link.sync(input),
    deps: [rest.id, value, field, form, labelable, fieldset?.legendId],
  }
}

export const parts = createParts(ratingPrimitive, ratingTags, groupField)

/**
 * Groups the stars of a rating: a radio group with one radio per star, and the hidden input that
 * submits the value.
 * Renders a `<div>` element and a hidden `<input>` beside it.
 *
 * Documentation: [Base UI Rating](https://base-ui.com/react/components/rating)
 */
export const RatingRoot = function RatingRoot(props: RatingRoot.Props) {
  const direction = useDirection()
  // The names' numbers are formatted in en-US while hydrating when no locale is given.
  const locale = useFormatLocale(props.locale)
  return <parts.Root {...(props as object)} locale={locale} direction={direction} />
} as unknown as React.ForwardRefExoticComponent<
  Omit<RatingRoot.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface RatingRootState extends FieldRootState {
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
  /**
   * Whether a `valueChangeAction` run is pending or waiting.
   */
  pending: boolean
  /**
   * The reason the last `valueChangeAction` run failed, until the next change starts.
   */
  actionError: unknown
}

export interface RatingRootProps extends Omit<
  BaseUIComponentProps<'div', RatingRootState>,
  'defaultValue' | 'onChange'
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
    | ((value: number | null, eventDetails: RatingRoot.ChangeEventDetails) => void)
    | undefined
  /**
   * An async function run after `onValueChange` with the new value and its details, which carry a
   * `signal`. While its promise is pending, the rating shows the new value and has `data-pending`;
   * when it rejects, the rating shows the last confirmed value again.
   * It runs inside `startTransition`.
   */
  valueChangeAction?:
    | ((
        value: number | null,
        eventDetails: ActionDetails<RatingRoot.ChangeEventDetails>,
      ) => unknown | Promise<unknown>)
    | undefined
  /**
   * Called with the reason when `valueChangeAction` fails.
   * Without it, the error is reported with `reportError`.
   */
  onActionError?:
    | ((error: unknown, eventDetails: RatingRoot.ChangeEventDetails) => void)
    | undefined
  /**
   * Event handler called when the hover preview changes: the value under a mouse or pen pointer,
   * or `null` when the preview ends.
   */
  onPreviewValueChange?:
    | ((value: number | null, eventDetails: RatingRoot.PreviewChangeEventDetails) => void)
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
  orientation?: Orientation | undefined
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
  inputRef?: React.Ref<HTMLInputElement> | undefined
}

export type RatingRootChangeEventReason = RatingChangeReason
export type RatingRootChangeEventDetails = BaseUIChangeEventDetails<RatingRoot.ChangeEventReason>
export type RatingRootPreviewChangeEventReason = RatingPreviewChangeReason
export type RatingRootPreviewChangeEventDetails =
  BaseUIChangeEventDetails<RatingRoot.PreviewChangeEventReason>

export namespace RatingRoot {
  export type State = RatingRootState
  export type Props = RatingRootProps
  export type ChangeEventReason = RatingRootChangeEventReason
  export type ChangeEventDetails = RatingRootChangeEventDetails
  export type PreviewChangeEventReason = RatingRootPreviewChangeEventReason
  export type PreviewChangeEventDetails = RatingRootPreviewChangeEventDetails
  export type Labels = RatingLabels
}
