import type {
  PasswordInputChangeEventDetails,
  PasswordInputChangeReason,
  PasswordInputLabels,
} from '@hamur/ui-core'
import type { FieldControlValueChangeEvent } from '../field/FieldControl'
import { PasswordInputInput } from './input'
import { PasswordInputIndicator, PasswordInputRoot, PasswordInputToggle } from './parts'

export { PasswordInputIndicator, PasswordInputInput, PasswordInputRoot, PasswordInputToggle }
export type { PasswordInputInputState } from './input'
export type { PasswordInputRootState, PasswordInputToggleState } from './parts'
export type { PasswordInputLabels }

export type PasswordInputRootChangeEventReason = PasswordInputChangeReason
export type PasswordInputRootChangeEventDetails = PasswordInputChangeEventDetails

export interface PasswordInputRootVisibleChangeEvent {
  visible: boolean
  details: PasswordInputRootChangeEventDetails
}

export type PasswordInputInputValueChangeEvent = FieldControlValueChangeEvent

/** Every part of the password input, for `imports: [PasswordInput]`. */
export const PasswordInput = [
  PasswordInputRoot,
  PasswordInputInput,
  PasswordInputToggle,
  PasswordInputIndicator,
] as const
