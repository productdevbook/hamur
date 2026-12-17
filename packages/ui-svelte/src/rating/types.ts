import type { Snippet } from 'svelte'
import type {
  ActionDetails,
  ChangeEventDetails,
  FieldRootState,
  RatingActionState,
  RatingChangeReason,
  RatingFill,
  RatingLabels,
  RatingOrientation,
  RatingPreviewChangeReason,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'

export type RatingRootChangeEventReason = RatingChangeReason
export type RatingRootChangeEventDetails = ChangeEventDetails<RatingRootChangeEventReason>
export type RatingRootPreviewChangeEventReason = RatingPreviewChangeReason
export type RatingRootPreviewChangeEventDetails =
  ChangeEventDetails<RatingRootPreviewChangeEventReason>
export type RatingRootLabels = RatingLabels

export interface RatingRootState extends FieldRootState, RatingActionState {
  /** Whether the user should be unable to change the rating. */
  readOnly: boolean
  /** Whether the user must choose a rating before submitting a form. */
  required: boolean
  /** Whether a hover preview is shown. */
  previewing: boolean
}

export interface RatingRootProps extends PartProps<RatingRootState> {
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
  /** Event handler called when the rating changes. It runs only when the value differs. */
  onValueChange?:
    | ((value: number | null, eventDetails: RatingRootChangeEventDetails) => void)
    | undefined
  /**
   * An async function run after `onValueChange` with the new value and its details, which carry a
   * `signal`. While its promise is pending, the rating shows the new value and has `data-pending`;
   * when it rejects, the rating shows the last confirmed value again.
   */
  valueChangeAction?:
    | ((value: number | null, details: ActionDetails<RatingRootChangeEventDetails>) => unknown)
    | undefined
  /** Called with the reason when `valueChangeAction` fails. Without it, the error is reported with `reportError`. */
  onActionError?: ((error: unknown, details: RatingRootChangeEventDetails) => void) | undefined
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
  /** The smallest value that can be set. When not given, it is `step`. */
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
  orientation?: RatingOrientation | undefined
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
  /** Identifies the field when a form is submitted. */
  name?: string | undefined
  /**
   * Identifies the form that owns the hidden input.
   * Useful when the rating is rendered outside the form.
   */
  form?: string | undefined
  /** A ref to access the hidden input element. */
  inputRef?:
    | { current: HTMLInputElement | null }
    | ((element: HTMLInputElement | null) => void)
    | undefined
  id?: string | undefined
}

export interface RatingItemState extends RatingRootState {
  /** Whether the rating's value is in this star. */
  checked: boolean
  /** Whether the star cannot be chosen: it or the rating is disabled, or it is below `min`. */
  disabled: boolean
  /** How much of the star the shown value (the preview, else the value) fills. */
  fill: RatingFill
}

export interface RatingItemProps extends PartProps<RatingItemState> {
  /** The star, from 1 to `max`. */
  value: number
  /**
   * Whether the star cannot be chosen. The arrow keys skip it.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the rendered element is a native `<button>`. Set to `true` when `render` is one.
   * @default false
   */
  nativeButton?: boolean | undefined
}

export interface RatingClearState extends RatingActionState {
  /** Whether there is no rating to clear, or the rating is disabled or read-only. */
  disabled: boolean
}

export interface RatingClearProps extends PartProps<RatingClearState> {
  /**
   * Whether the button stays focusable while there is nothing to clear, so focus stays on it
   * after a press.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
  /**
   * Whether the rendered element is a native `<button>`. Set to `false` when `render` is not one.
   * @default true
   */
  nativeButton?: boolean | undefined
}

export interface RatingValueState extends RatingActionState {
  /** Whether a hover preview is shown. */
  previewing: boolean
}

export interface RatingValueProps extends Omit<PartProps<RatingValueState>, 'children'> {
  /**
   * The text: a snippet of the value and the hover preview (each `null` when there is none).
   * By default, the shown value as `labels.value` ("3 out of 5"), empty for no rating.
   */
  children?: Snippet<[value: number | null, previewValue: number | null]> | undefined
}
