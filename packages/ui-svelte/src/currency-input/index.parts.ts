import type {
  CurrencyInputFormat,
  CurrencyInputPlacement,
  CurrencyInputRoundingMode,
  CurrencyInputSide,
} from '@hamur/ui-core'

export { Root, Input, Symbol } from './parts/index.parts'
export {
  formatCurrencyInput as format,
  parseCurrencyInput as parse,
  getCurrencyFractionDigits as getFractionDigits,
} from '@hamur/ui-core'

export type Format = CurrencyInputFormat
export type Placement = CurrencyInputPlacement
export type RoundingMode = CurrencyInputRoundingMode
export type Side = CurrencyInputSide
