import type { FieldRootState, RadioState } from '@hamur/ui-core'
import type { TransitionStatus } from '../internals/internals.svelte'
import type { PartProps } from '../internals/primitive.svelte'

export type RadioRootState = FieldRootState & RadioState

export interface RadioRootProps<Value = any> extends PartProps<RadioRootState> {
  /** The unique identifying value of the radio in a group. */
  value: Value
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user must choose a value before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /**
   * Whether the user should be unable to select the radio button.
   * @default false
   */
  readOnly?: boolean | undefined
  /** A ref to access the hidden input element. Its `current` is set while the input is mounted. */
  inputRef?:
    | { current: HTMLInputElement | null }
    | ((element: HTMLInputElement | null) => void)
    | undefined
  /** The id of the hidden input, or of the root when `nativeButton` is set. */
  id?: string | undefined
  /**
   * Whether the rendered element is a native `<button>`.
   * @default false
   */
  nativeButton?: boolean | undefined
}

export interface RadioIndicatorState extends RadioRootState {
  /** The transition status of the component. */
  transitionStatus: TransitionStatus
}

export interface RadioIndicatorProps extends PartProps<RadioIndicatorState> {
  /**
   * Whether to keep the HTML element in the DOM when the radio button is inactive.
   * @default false
   */
  keepMounted?: boolean | undefined
}
