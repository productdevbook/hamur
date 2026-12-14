import { enableActions } from '@hamur/ui-core/action'

enableActions()

export * as PhoneInput from './index.parts'
export type * from './types'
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
