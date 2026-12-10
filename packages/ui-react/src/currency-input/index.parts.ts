import type {
  CurrencyInputFormat,
  CurrencyInputPlacement,
  CurrencyInputRoundingMode,
  CurrencyInputSide,
} from '@hamur/ui-core'

export { CurrencyInputRoot as Root } from './root/CurrencyInputRoot'
export { CurrencyInputInput as Input } from './input/CurrencyInputInput'
export { CurrencyInputSymbol as Symbol } from './symbol/CurrencyInputSymbol'
export {
  formatCurrencyInput as format,
  parseCurrencyInput as parse,
  getCurrencyFractionDigits as getFractionDigits,
} from '@hamur/ui-core'

export type Format = CurrencyInputFormat
export type Placement = CurrencyInputPlacement
export type RoundingMode = CurrencyInputRoundingMode
export type Side = CurrencyInputSide
