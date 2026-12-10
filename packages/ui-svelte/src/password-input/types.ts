import type {
  FieldRootState,
  PasswordInputChangeEventDetails,
  PasswordInputChangeReason,
  PasswordInputLabels,
} from '@hamur/ui-core'
import type { HTMLInputAttributes } from 'svelte/elements'
import type { PartProps } from '../internals/primitive.svelte'
import type { InputChangeEventDetails as FieldControlChangeEventDetails } from '../input/types'

export type PasswordInputRootLabels = PasswordInputLabels
export type PasswordInputRootChangeEventReason = PasswordInputChangeReason
export type PasswordInputRootChangeEventDetails = PasswordInputChangeEventDetails

export interface PasswordInputRootState {
  /** Whether the password is shown as text. */
  visible: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
}

export interface PasswordInputRootProps extends PartProps<PasswordInputRootState> {
  /**
   * Whether the password is shown as text.
   * This is the controlled counterpart of `defaultVisible`.
   */
  visible?: boolean | undefined
  /**
   * Whether the password is initially shown as text.
   * This is the uncontrolled counterpart of `visible`.
   * @default false
   */
  defaultVisible?: boolean | undefined
  /**
   * Callback fired before the visibility changes: on a toggle press, and when the form is
   * submitted or reset, or the page is restored from the back-forward cache while it is shown.
   */
  onVisibleChange?:
    | ((visible: boolean, eventDetails: PasswordInputRootChangeEventDetails) => void)
    | undefined
  /**
   * Whether the input and the toggle should ignore user interaction.
   * Merged with the `disabled` of `Field.Root`.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * The texts of the password input: `toggle`, the toggle's name when it has no `aria-label` or
   * `aria-labelledby` ("Show password"). It does not change with the state.
   */
  labels?: Partial<PasswordInputLabels> | undefined
}

export interface PasswordInputToggleState {
  /** Whether the password is shown as text. */
  visible: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
}

export interface PasswordInputToggleProps extends PartProps<PasswordInputToggleState> {
  /**
   * Whether the rendered element is a native `<button>`. Set to `false` when `render` is not one.
   * @default true
   */
  nativeButton?: boolean | undefined
}

export interface PasswordInputIndicatorState {
  /** Whether the password is shown as text. */
  visible: boolean
}

export interface PasswordInputIndicatorProps extends PartProps<PasswordInputIndicatorState> {}

export interface PasswordInputInputState extends FieldRootState {
  disabled: boolean
  /** Whether the password is shown as text. */
  visible: boolean
}

export type PasswordInputInputChangeEventDetails = FieldControlChangeEventDetails

export interface PasswordInputInputProps
  extends
    PartProps<PasswordInputInputState>,
    Omit<
      HTMLInputAttributes,
      | keyof PartProps
      | 'value'
      | 'defaultValue'
      | 'id'
      | 'name'
      | 'type'
      | 'disabled'
      | 'autocomplete'
      | 'autocapitalize'
      | 'spellcheck'
    > {
  id?: string | undefined
  name?: string | undefined
  /** Controlled value. Pair with `onValueChange`. */
  value?: string | number | undefined
  defaultValue?: string | number | undefined
  onValueChange?:
    | ((value: string, details: PasswordInputInputChangeEventDetails) => void)
    | undefined
  autofocus?: boolean | undefined
  /**
   * The `autocomplete` token list. Use `'new-password'` on sign-up and password change forms.
   * @default 'current-password'
   */
  autoComplete?: string | undefined
  /**
   * The `autocapitalize` hint for virtual keyboards.
   * @default 'off'
   */
  autoCapitalize?: string | undefined
  /**
   * Whether the browser checks the spelling of the value.
   * @default false
   */
  spellCheck?: boolean | 'true' | 'false' | undefined
}
