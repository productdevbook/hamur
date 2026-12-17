import type {
  ActionDetails,
  ChangeEventDetails,
  SegmentGroupChangeEventReason,
  SegmentGroupOrientation,
  SegmentIndicatorActivationDirection,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'
import type { RadioGroupState } from '../radio-group/types'
import type { RadioRootState } from '../radio/types'

export interface SegmentGroupRootState extends RadioGroupState {
  /** The checked value, or `null` when nothing is checked. */
  value: unknown
  /** The layout direction of the segments. */
  orientation: SegmentGroupOrientation
}

export type SegmentGroupRootChangeEventReason = SegmentGroupChangeEventReason
export type SegmentGroupRootChangeEventDetails =
  ChangeEventDetails<SegmentGroupRootChangeEventReason>

export interface SegmentGroupRootProps<Value = any> extends PartProps<SegmentGroupRootState> {
  /**
   * The controlled value of the checked segment, or `null` for none.
   * To render an uncontrolled segment group, use the `defaultValue` prop instead.
   */
  value?: Value | null | undefined
  /**
   * The uncontrolled value of the segment checked when the component is initially rendered, and
   * the value a form reset brings back.
   * To render a controlled segment group, use the `value` prop instead.
   */
  defaultValue?: Value | null | undefined
  /** Called when the value changes. Call `details.cancel()` to keep the old value. */
  onValueChange?:
    | ((value: Value, eventDetails: SegmentGroupRootChangeEventDetails) => void)
    | undefined
  /**
   * An async function run after `onValueChange` with the new value and its details, which carry a
   * `signal`. While its promise is pending, the group shows the new value and has `data-pending`;
   * when it rejects, the group shows the last confirmed value again.
   */
  valueChangeAction?:
    | ((value: Value | null, details: ActionDetails<SegmentGroupRootChangeEventDetails>) => unknown)
    | undefined
  /** Called with the reason when `valueChangeAction` fails. Without it, the error is reported with `reportError`. */
  onActionError?:
    | ((error: unknown, details: SegmentGroupRootChangeEventDetails) => void)
    | undefined
  /**
   * The layout direction of the segments.
   * @default 'horizontal'
   */
  orientation?: SegmentGroupOrientation | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to check a different segment.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Whether the user must choose a value before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /** Identifies the field when a form is submitted. */
  name?: string | undefined
  /** Identifies the form that owns the hidden inputs. Useful when the segment group is rendered outside the form. */
  form?: string | undefined
  /** A ref to access the hidden input element. */
  inputRef?:
    | { current: HTMLInputElement | null }
    | ((element: HTMLInputElement | null) => void)
    | undefined
  [attribute: string]: unknown
}

export interface SegmentGroupItemState extends RadioRootState {
  /** The layout direction of the segments. */
  orientation: SegmentGroupOrientation
}

export interface SegmentGroupItemProps<Value = any> extends PartProps<SegmentGroupItemState> {
  /** The unique identifying value of the segment in the group. */
  value: Value
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to check the segment.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Whether the user must choose a value before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /**
   * Whether the rendered element is a native `<button>`.
   * @default false
   */
  nativeButton?: boolean | undefined
  /** A ref to access the hidden input element. */
  inputRef?:
    | { current: HTMLInputElement | null }
    | ((element: HTMLInputElement | null) => void)
    | undefined
  [attribute: string]: unknown
}

export interface SegmentGroupIndicatorState {
  /** The checked value. */
  value: unknown
  /** The layout direction of the segments. */
  orientation: SegmentGroupOrientation
  /** The direction of the last move, `none` for the first measure and a resize. */
  activationDirection: SegmentIndicatorActivationDirection
  /** Whether the current geometry comes from a resize, until the next animation frame. */
  resizing: boolean
  /** Whether a `valueChangeAction` run is pending or waiting. */
  pending: boolean
  /** The reason the last `valueChangeAction` run failed, until the next change starts. */
  actionError: unknown
}

export interface SegmentGroupIndicatorProps extends PartProps<SegmentGroupIndicatorState> {
  /**
   * Whether to render itself before hydration.
   * This minimizes the time that the indicator isn't visible after server-side rendering.
   * @default false
   */
  renderBeforeHydration?: boolean | undefined
  [attribute: string]: unknown
}
