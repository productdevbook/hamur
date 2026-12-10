import type { ActionDetails, ChangeEventDetails } from '@hamur/ui-core'
import type { FieldRootState, SwitchActionState, SwitchState } from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'

export type SwitchRootState = FieldRootState & SwitchState & SwitchActionState

export type SwitchRootChangeEventDetails = ChangeEventDetails<'none'>

export interface SwitchRootProps extends PartProps<SwitchRootState> {
  /** Whether the switch is checked. Controlled: pair with `onCheckedChange`. */
  checked?: boolean | undefined
  /** Whether the switch is initially checked. */
  defaultChecked?: boolean | undefined
  /** Called when the checked state changes. Call `details.cancel()` to keep the old state. */
  onCheckedChange?: ((checked: boolean, details: SwitchRootChangeEventDetails) => void) | undefined
  /**
   * An async function run after `onCheckedChange` with the new value and its details, which carry a
   * `signal`. While its promise is pending, the switch shows the new value and its parts have
   * `data-pending`; when it rejects, the switch shows the last confirmed value again.
   */
  checkedChangeAction?:
    | ((checked: boolean, details: ActionDetails<SwitchRootChangeEventDetails>) => unknown)
    | undefined
  /** Called with the reason when `checkedChangeAction` fails. Without it, the error is reported with `reportError`. */
  onActionError?: ((error: unknown, details: SwitchRootChangeEventDetails) => void) | undefined
  disabled?: boolean | undefined
  readOnly?: boolean | undefined
  required?: boolean | undefined
  /** Whether the rendered element is a native `<button>`. */
  nativeButton?: boolean | undefined
  id?: string | undefined
  name?: string | undefined
  form?: string | undefined
  value?: string | undefined
  /** The value submitted with `name` when unchecked. */
  uncheckedValue?: string | undefined
  /** A ref to the hidden `<input>`. Its `current` is set while the input is mounted. */
  inputRef?:
    | { current: HTMLInputElement | null }
    | ((element: HTMLInputElement | null) => void)
    | undefined
}

export interface SwitchThumbProps extends PartProps<SwitchRootState> {}
