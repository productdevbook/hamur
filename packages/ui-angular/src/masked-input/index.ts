import type {
  MaskedInputChangeEventDetails,
  MaskedInputCompleteEventDetails,
  MaskedInputInvalidEventDetails,
} from '@hamur/ui-core'
import { MaskedInputGuide, MaskedInputInput, MaskedInputRoot } from './parts'

export { MaskedInputGuide, MaskedInputInput, MaskedInputRoot }
export type { MaskedInputGuideState, MaskedInputInputState, MaskedInputRootState } from './parts'
export { formatMaskedInput, conformMaskedInput } from '@hamur/ui-core'
export type {
  MaskedInputFormValue,
  MaskedInputMask,
  MaskedInputMaskProp,
  MaskedInputToken,
  MaskedInputTokens,
} from '@hamur/ui-core'

export interface MaskedInputValueChangeEvent {
  value: string
  details: MaskedInputChangeEventDetails
}

export interface MaskedInputValueCompleteEvent {
  value: string
  details: MaskedInputCompleteEventDetails
}

export interface MaskedInputValueInvalidEvent {
  value: string
  details: MaskedInputInvalidEventDetails
}

/** Every part of the masked input, for `imports: [MaskedInput]`. */
export const MaskedInput = [MaskedInputRoot, MaskedInputInput, MaskedInputGuide] as const
