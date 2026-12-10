import type {
  ActionDetails,
  ChangeEventDetails,
  FieldRootState,
  NumberFieldDirection,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'

export type NumberFieldRootChangeEventReason =
  | 'input-change'
  | 'input-clear'
  | 'input-blur'
  | 'input-paste'
  | 'keyboard'
  | 'increment-press'
  | 'decrement-press'
  | 'wheel'
  | 'scrub'
  | 'none'

export interface ChangeEventCustomProperties {
  direction?: NumberFieldDirection | undefined
}

export type NumberFieldRootChangeEventDetails =
  ChangeEventDetails<NumberFieldRootChangeEventReason> & ChangeEventCustomProperties

export type NumberFieldRootCommitEventReason =
  | 'input-blur'
  | 'input-clear'
  | 'keyboard'
  | 'increment-press'
  | 'decrement-press'
  | 'wheel'
  | 'scrub'
  | 'none'

export interface NumberFieldRootCommitEventDetails {
  reason: NumberFieldRootCommitEventReason
  event: Event
}

export interface NumberFieldRootState extends FieldRootState {
  /** The raw numeric value of the field. */
  value: number | null
  /** The formatted string value presented in the input element. */
  inputValue: string
  /** Whether the user must enter a value before submitting a form. */
  required: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
  /** Whether the user should be unable to change the field value. */
  readOnly: boolean
  /** Whether the user is currently scrubbing the field. */
  scrubbing: boolean
  /** Whether a `valueCommittedAction` run is pending or waiting. */
  pending: boolean
  /** The reason the last `valueCommittedAction` run failed, until the next change starts. */
  actionError: unknown
}

export interface NumberFieldRootProps extends PartProps<NumberFieldRootState> {
  /** The id of the input element. */
  id?: string | undefined
  /** The minimum value of the input element. */
  min?: number | undefined
  /** The maximum value of the input element. */
  max?: number | undefined
  /**
   * When true, direct text entry may be outside the `min`/`max` range without clamping,
   * so native range underflow/overflow validation can occur.
   * Step-based interactions (keyboard arrows, buttons, wheel, scrub) still clamp.
   * @default false
   */
  allowOutOfRange?: boolean | undefined
  /**
   * The small step value of the input element when incrementing while the alt key is held.
   * Snaps to multiples of this value when `snapOnStep` is enabled.
   * @default 0.1
   */
  smallStep?: number | undefined
  /**
   * Amount to increment and decrement with the buttons and arrow keys, or to scrub with pointer movement in the scrub area.
   * To always enable step validation on form submission, specify the `min` prop explicitly in conjunction with this prop.
   * Specify `step="any"` to always disable step validation; interactive stepping then uses a base amount of `1`, while the alt and shift keys still step by `smallStep` and `largeStep`.
   * @default 1
   */
  step?: number | 'any' | undefined
  /**
   * The large step value of the input element when incrementing while the shift key is held.
   * Snaps to multiples of this value when `snapOnStep` is enabled.
   * @default 10
   */
  largeStep?: number | undefined
  /**
   * Whether the user must enter a value before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to change the field value.
   * @default false
   */
  readOnly?: boolean | undefined
  /** Identifies the field when a form is submitted. */
  name?: string | undefined
  /**
   * Identifies the form that owns the hidden input.
   * Useful when the number field is rendered outside the form.
   */
  form?: string | undefined
  /** The raw numeric value of the field. */
  value?: number | null | undefined
  /**
   * The uncontrolled value of the field when it's initially rendered.
   *
   * To render a controlled number field, use the `value` prop instead.
   */
  defaultValue?: number | undefined
  /**
   * Whether to allow the user to scrub the input value with the mouse wheel while focused and
   * hovering over the input.
   * @default false
   */
  allowWheelScrub?: boolean | undefined
  /**
   * Whether the value should snap to the nearest step when incrementing or decrementing.
   * @default false
   */
  snapOnStep?: boolean | undefined
  /** Options to format the input value. */
  format?: Intl.NumberFormatOptions | undefined
  /**
   * Callback fired when the number value changes.
   *
   * The `eventDetails.reason` indicates what triggered the change:
   * - `'input-change'` for parseable typing or programmatic text updates
   * - `'input-clear'` when the field becomes empty
   * - `'input-blur'` when formatting (and clamping, if enabled) occurs on blur
   * - `'input-paste'` for paste interactions
   * - `'keyboard'` for arrow-key/Home/End stepping (typing digits uses `'input-change'`/`'input-clear'`)
   * - `'increment-press'` / `'decrement-press'` for button presses on the increment and decrement controls
   * - `'wheel'` for wheel-based scrubbing
   * - `'scrub'` for scrub area drags
   */
  onValueChange?:
    | ((value: number | null, eventDetails: NumberFieldRootChangeEventDetails) => void)
    | undefined
  /**
   * Callback function that is fired when the value is committed.
   * It runs later than `onValueChange`, when:
   * - The input is blurred after typing a value.
   * - The pointer is released after scrubbing or pressing the increment/decrement buttons.
   *
   * It runs simultaneously with `onValueChange` when interacting with the keyboard or the
   * mouse wheel.
   *
   * **Warning**: This is a generic event not a change event.
   */
  onValueCommitted?:
    | ((value: number | null, eventDetails: NumberFieldRootCommitEventDetails) => void)
    | undefined
  /**
   * An async function run after `onValueCommitted` with the committed value and its details, which
   * carry a `signal`. While its promise is pending, the parts of the field have `data-pending`;
   * when it rejects, the field shows the last confirmed value again.
   */
  valueCommittedAction?:
    | ((
        value: number | null,
        eventDetails: ActionDetails<NumberFieldRootCommitEventDetails>,
      ) => unknown)
    | undefined
  /** Called with the reason when `valueCommittedAction` fails. Without it, the error is reported with `reportError`. */
  onActionError?:
    | ((error: unknown, eventDetails: NumberFieldRootCommitEventDetails) => void)
    | undefined
  /**
   * The locale of the input element.
   * Defaults to the user's runtime locale.
   */
  locale?: Intl.LocalesArgument | undefined
  /** A ref to access the hidden input element. */
  inputRef?:
    | { current: HTMLInputElement | null }
    | ((element: HTMLInputElement | null) => void)
    | undefined
}

export interface NumberFieldGroupState extends NumberFieldRootState {}

export interface NumberFieldGroupProps extends PartProps<NumberFieldGroupState> {}

export interface NumberFieldStepperButtonState extends NumberFieldRootState {}

export interface NumberFieldStepperButtonProps extends PartProps<NumberFieldStepperButtonState> {
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the rendered element is a native `<button>`. Set to `false` when `render` is not one.
   * @default true
   */
  nativeButton?: boolean | undefined
}

export interface NumberFieldIncrementState extends NumberFieldStepperButtonState {}

export interface NumberFieldIncrementProps extends NumberFieldStepperButtonProps {}

export interface NumberFieldDecrementState extends NumberFieldStepperButtonState {}

export interface NumberFieldDecrementProps extends NumberFieldStepperButtonProps {}

export interface NumberFieldInputState extends NumberFieldRootState {}

export interface NumberFieldInputProps extends PartProps<NumberFieldInputState> {
  /**
   * A user-friendly description of the input's role for assistive tech. This is a role
   * description, not an accessible name; use `Field.Label` or `aria-label` to name the control.
   * @default 'Number field'
   */
  'aria-roledescription'?: string | undefined
}

export interface NumberFieldScrubAreaState extends NumberFieldRootState {}

export interface NumberFieldScrubAreaProps extends PartProps<NumberFieldScrubAreaState> {
  /**
   * Cursor movement direction in the scrub area.
   * @default 'horizontal'
   */
  direction?: 'horizontal' | 'vertical' | undefined
  /**
   * Determines how many pixels the cursor must move to change the value by one step.
   * @default 2
   */
  pixelSensitivity?: number | undefined
  /**
   * A distance in pixels that the cursor can move before it teleports to the opposite side of
   * the scrub area (a larger value means a larger area). By default, the cursor wraps at the
   * viewport edges.
   */
  teleportDistance?: number | undefined
}

export interface NumberFieldScrubAreaCursorState extends NumberFieldRootState {}

export interface NumberFieldScrubAreaCursorProps extends PartProps<NumberFieldScrubAreaCursorState> {}
