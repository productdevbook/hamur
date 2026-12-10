import type {
  CurrencyInputChangeEventDetails,
  CurrencyInputCommitEventDetails,
  CurrencyInputInvalidEventDetails,
} from '@hamur/ui-core'
import { CurrencyInputInput, CurrencyInputRoot, CurrencyInputSymbol } from './parts'

export { CurrencyInputInput, CurrencyInputRoot, CurrencyInputSymbol }
export type {
  CurrencyInputInputState,
  CurrencyInputRootState,
  CurrencyInputSymbolState,
} from './parts'
export { formatCurrencyInput, parseCurrencyInput, getCurrencyFractionDigits } from '@hamur/ui-core'
export type {
  CurrencyInputFormat,
  CurrencyInputFormatOptions,
  CurrencyInputPlacement,
  CurrencyInputRoundingMode,
  CurrencyInputSide,
} from '@hamur/ui-core'

export interface CurrencyInputValueChangeEvent {
  value: string | null
  details: CurrencyInputChangeEventDetails
}

export interface CurrencyInputValueCommittedEvent {
  value: string | null
  details: CurrencyInputCommitEventDetails
}

export interface CurrencyInputValueInvalidEvent {
  value: string
  details: CurrencyInputInvalidEventDetails
}

/** Every part of the currency input, for `imports: [CurrencyInput]`. */
export const CurrencyInput = [CurrencyInputRoot, CurrencyInputInput, CurrencyInputSymbol] as const
