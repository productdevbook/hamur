import type {
  MaskedInputFormValue,
  MaskedInputMask,
  MaskedInputMaskProp,
  MaskedInputToken,
  MaskedInputTokens,
} from '@hamur/ui-core'

export { MaskedInputRoot as Root } from './root/MaskedInputRoot'
export { MaskedInputInput as Input } from './input/MaskedInputInput'
export { MaskedInputGuide as Guide } from './guide/MaskedInputGuide'
export { formatMaskedInput as format, conformMaskedInput as conform } from '@hamur/ui-core'

export type Mask = MaskedInputMask
export type MaskProp = MaskedInputMaskProp
export type Token = MaskedInputToken
export type Tokens = MaskedInputTokens
export type FormValue = MaskedInputFormValue
