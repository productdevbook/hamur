'use client'
import * as React from 'react'
import { setActionScope } from '@hamur/ui-core/action'
import type { ActionDetails } from '@hamur/ui-core/action'
import * as ReactDOM from 'react-dom'
import { SafeReact } from '@hamur/ui-utils/safeReact'
import { numberFieldPrimitive, numberFieldTags } from '@hamur/ui-dom/number-field'
import { createParts } from '../../internals/primitive'
import { formControl } from '../../internals/primitive-form'
import type { FieldRootState } from '../../field/root/FieldRoot'
import type { BaseUIComponentProps } from '../../internals/types'
import type {
  BaseUIChangeEventDetails,
  BaseUIGenericEventDetails,
} from '../../internals/createBaseUIEventDetails'
import type { REASONS } from '../../internals/reasons'

export const parts = createParts(numberFieldPrimitive, numberFieldTags, formControl)

// An action prop runs in a Transition, as React's `*Action` props do (decision 210, row 18).
setActionScope(React.startTransition)
const Root = parts.Root as unknown as React.FC<NumberFieldRoot.Props & { renderer: object }>
const RENDERER = {
  flushSync: ReactDOM.flushSync,
  ownerStack: () => SafeReact.captureOwnerStack?.(),
}

/**
 * Groups all parts of the number field and manages its state.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Number Field](https://base-ui.com/react/components/number-field)
 */
export function NumberFieldRoot(componentProps: NumberFieldRoot.Props) {
  return <Root {...componentProps} renderer={RENDERER} />
}

interface ChangeEventCustomProperties {
  direction?: -1 | 1 | undefined
}

export interface NumberFieldRootProps extends Omit<
  BaseUIComponentProps<'div', NumberFieldRootState>,
  'onChange'
> {
  /**
   * The id of the input element.
   */
  id?: string | undefined
  /**
   * The minimum value of the input element.
   */
  min?: number | undefined
  /**
   * The maximum value of the input element.
   */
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
  /**
   * Identifies the field when a form is submitted.
   */
  name?: string | undefined
  /**
   * Identifies the form that owns the hidden input.
   * Useful when the number field is rendered outside the form.
   */
  form?: string | undefined
  /**
   * The raw numeric value of the field.
   */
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
  /**
   * Options to format the input value.
   */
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
    | ((value: number | null, eventDetails: NumberFieldRoot.ChangeEventDetails) => void)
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
    | ((value: number | null, eventDetails: NumberFieldRoot.CommitEventDetails) => void)
    | undefined
  /**
   * An async function run after `onValueCommitted` with the committed value and its details, which
   * carry a `signal`. While its promise is pending, the parts of the field have `data-pending`;
   * when it rejects, the field shows the last confirmed value again.
   * It runs inside `startTransition`.
   */
  valueCommittedAction?:
    | ((
        value: number | null,
        eventDetails: ActionDetails<NumberFieldRoot.CommitEventDetails>,
      ) => unknown)
    | undefined
  /**
   * Called with the reason when `valueCommittedAction` fails.
   * Without it, the error is reported with `reportError`.
   */
  onActionError?:
    | ((error: unknown, eventDetails: NumberFieldRoot.CommitEventDetails) => void)
    | undefined
  /**
   * The locale of the input element.
   * Defaults to the user's runtime locale.
   */
  locale?: Intl.LocalesArgument | undefined
  /**
   * A ref to access the hidden input element.
   */
  inputRef?: React.Ref<HTMLInputElement> | undefined
}

export interface NumberFieldRootState extends FieldRootState {
  /**
   * The raw numeric value of the field.
   */
  value: number | null
  /**
   * The formatted string value presented in the input element.
   */
  inputValue: string
  /**
   * Whether the user must enter a value before submitting a form.
   */
  required: boolean
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the user should be unable to change the field value.
   */
  readOnly: boolean
  /**
   * Whether the user is currently scrubbing the field.
   */
  scrubbing: boolean
  /**
   * Whether a `valueCommittedAction` run is pending or waiting.
   */
  pending: boolean
  /**
   * The reason the last `valueCommittedAction` run failed, until the next change starts.
   */
  actionError: unknown
}

export type NumberFieldRootChangeEventReason =
  | typeof REASONS.inputChange
  | typeof REASONS.inputClear
  | typeof REASONS.inputBlur
  | typeof REASONS.inputPaste
  | typeof REASONS.keyboard
  | typeof REASONS.incrementPress
  | typeof REASONS.decrementPress
  | typeof REASONS.wheel
  | typeof REASONS.scrub
  | typeof REASONS.none
export type NumberFieldRootChangeEventDetails = BaseUIChangeEventDetails<
  NumberFieldRootChangeEventReason,
  ChangeEventCustomProperties
>

// `none` is kept for consistency with other components even though the number field never
// commits with it.
export type NumberFieldRootCommitEventReason =
  | typeof REASONS.inputBlur
  | typeof REASONS.inputClear
  | typeof REASONS.keyboard
  | typeof REASONS.incrementPress
  | typeof REASONS.decrementPress
  | typeof REASONS.wheel
  | typeof REASONS.scrub
  | typeof REASONS.none
export type NumberFieldRootCommitEventDetails =
  BaseUIGenericEventDetails<NumberFieldRoot.CommitEventReason>

export namespace NumberFieldRoot {
  export type State = NumberFieldRootState
  export type Props = NumberFieldRootProps
  export type ChangeEventReason = NumberFieldRootChangeEventReason
  export type ChangeEventDetails = NumberFieldRootChangeEventDetails
  export type CommitEventReason = NumberFieldRootCommitEventReason
  export type CommitEventDetails = NumberFieldRootCommitEventDetails
}
