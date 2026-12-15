import type {
  PhoneInputChangeEventDetails,
  PhoneInputChangeEventReason,
  PhoneInputCountryChangeEventDetails,
  PhoneInputCountryChangeEventReason,
  PhoneInputInvalidEventDetails,
  PhoneInputInvalidEventReason,
} from '@hamur/ui-core'
import type { ComboboxRuntime } from '@hamur/ui-dom/popups/comboboxRuntime'

export type { PhoneInputMetadataLoader } from '@hamur/ui-dom/phone-input'

export type PhoneInputRootChangeEventReason = PhoneInputChangeEventReason
export type PhoneInputRootChangeEventDetails = PhoneInputChangeEventDetails
export type PhoneInputRootCountryChangeEventReason = PhoneInputCountryChangeEventReason
export type PhoneInputRootCountryChangeEventDetails = PhoneInputCountryChangeEventDetails
export type PhoneInputRootInvalidEventReason = PhoneInputInvalidEventReason
export type PhoneInputRootInvalidEventDetails = PhoneInputInvalidEventDetails

/** `valueChange`: the number in E.164, or `''`. */
export interface PhoneInputValueChangeEvent {
  value: string
  details: PhoneInputRootChangeEventDetails
}

/** `countryChange`: the region, or `null`. */
export interface PhoneInputCountryChangeEvent {
  country: string | null
  details: PhoneInputRootCountryChangeEventDetails
}

/** `valueInvalid`: the rejected text. */
export interface PhoneInputValueInvalidEvent {
  value: string
  details: PhoneInputRootInvalidEventDetails
}

export type PhoneInputStore = ComboboxRuntime['store']
