import { formatPhoneInput, getPhoneInputCountries, parsePhoneInput } from '@hamur/ui-core'
import {
  ComboboxCollection,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxGroupLabel,
  ComboboxIcon,
  ComboboxInput,
  ComboboxItem,
  ComboboxItemIndicator,
  ComboboxList,
  ComboboxPopup,
  ComboboxPortal,
  ComboboxPositioner,
  ComboboxSeparator,
  ComboboxStatus,
} from '../combobox/base'
import {
  PhoneInputCallingCode,
  PhoneInputFlag,
  PhoneInputInput,
  PhoneInputRoot,
  PhoneInputTrigger,
  PhoneInputValue,
} from './parts'

export {
  PhoneInputCallingCode,
  PhoneInputFlag,
  PhoneInputInput,
  PhoneInputRoot,
  PhoneInputTrigger,
  PhoneInputValue,
}
// The country picker's parts are the Combobox's: each answers to its `hamurPhoneInput*` selector
// too, and the Combobox's Input is the picker's Search.
export {
  ComboboxCollection as PhoneInputCollection,
  ComboboxEmpty as PhoneInputEmpty,
  ComboboxGroup as PhoneInputGroup,
  ComboboxGroupLabel as PhoneInputGroupLabel,
  ComboboxIcon as PhoneInputIcon,
  ComboboxInput as PhoneInputSearch,
  ComboboxItem as PhoneInputItem,
  ComboboxItemIndicator as PhoneInputItemIndicator,
  ComboboxList as PhoneInputList,
  ComboboxPopup as PhoneInputPopup,
  ComboboxPortal as PhoneInputPortal,
  ComboboxPositioner as PhoneInputPositioner,
  ComboboxSeparator as PhoneInputSeparator,
  ComboboxStatus as PhoneInputStatus,
}
export type {
  PhoneInputCallingCodeState,
  PhoneInputFlagState,
  PhoneInputInputState,
  PhoneInputRootState,
  PhoneInputTriggerState,
  PhoneInputValueState,
} from './parts'
export type {
  PhoneInputCountryChangeEvent,
  PhoneInputMetadataLoader,
  PhoneInputRootChangeEventDetails,
  PhoneInputRootChangeEventReason,
  PhoneInputRootCountryChangeEventDetails,
  PhoneInputRootCountryChangeEventReason,
  PhoneInputRootInvalidEventDetails,
  PhoneInputRootInvalidEventReason,
  PhoneInputStore,
  PhoneInputValueChangeEvent,
  PhoneInputValueInvalidEvent,
} from './types'
export type {
  PhoneInputCountry,
  PhoneInputCountryNameGetter,
  PhoneInputFormat,
  PhoneInputLengthError,
  PhoneInputMetadata,
  PhoneInputNumberFormat,
  PhoneInputParsed,
  PhoneInputRegion,
} from '@hamur/ui-core'
export { formatPhoneInput, getPhoneInputCountries, parsePhoneInput }

/** Every part of the phone input, for `imports: [PhoneInput]`. */
export const PhoneInput = [
  PhoneInputRoot,
  PhoneInputTrigger,
  PhoneInputValue,
  PhoneInputFlag,
  PhoneInputCallingCode,
  PhoneInputInput,
  ComboboxIcon,
  ComboboxPortal,
  ComboboxPositioner,
  ComboboxPopup,
  ComboboxInput,
  ComboboxList,
  ComboboxCollection,
  ComboboxGroup,
  ComboboxGroupLabel,
  ComboboxSeparator,
  ComboboxItem,
  ComboboxItemIndicator,
  ComboboxEmpty,
  ComboboxStatus,
] as const
