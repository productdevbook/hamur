import * as PhoneInputParts from './index.parts'
import { formatPhoneInput, getPhoneInputCountries, parsePhoneInput } from '@hamur/ui-core'

export const PhoneInput = Object.assign({}, PhoneInputParts, {
  format: formatPhoneInput,
  parse: parsePhoneInput,
  getCountries: getPhoneInputCountries,
})

export type * from './PhoneInputRoot'
export type * from './PhoneInputParts'
export type {
  PhoneInputCountry,
  PhoneInputFormat,
  PhoneInputLengthError,
  PhoneInputMetadata,
  PhoneInputNumberFormat,
  PhoneInputParsed,
  PhoneInputRegion,
} from '@hamur/ui-core'
export type { PhoneInputMetadataLoader } from '@hamur/ui-dom/phone-input'
