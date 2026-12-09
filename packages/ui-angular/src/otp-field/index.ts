import type { ChangeEventDetails } from '@hamur/ui-core'
import { Separator } from '../separator'
import { OTPFieldInput, OTPFieldRoot } from './parts'

// `Separator` is exported here too, so `imports: [OTPField]` compiles ahead of time (BN-269).
export { OTPFieldInput, OTPFieldRoot, Separator }

/** `imports: [OTPField]` brings in every part; `OTPField.Separator` is the generic `Separator`. */
export const OTPField = [OTPFieldRoot, OTPFieldInput, Separator] as const
export type { OTPFieldInputState, OTPFieldRootState } from './parts'

export type OTPFieldChangeEventDetails = ChangeEventDetails

export interface OTPFieldGenericEventDetails {
  reason: string
  event: Event
}

export interface OTPFieldValueChangeEvent {
  value: string
  details: OTPFieldChangeEventDetails
}

export interface OTPFieldValueCompleteEvent {
  value: string
  details: OTPFieldGenericEventDetails
}

export interface OTPFieldValueInvalidEvent {
  value: string
  details: OTPFieldGenericEventDetails
}
