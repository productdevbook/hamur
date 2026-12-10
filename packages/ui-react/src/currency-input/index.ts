export * as CurrencyInput from './index.parts'

export { formatCurrencyInput, parseCurrencyInput, getCurrencyFractionDigits } from '@hamur/ui-core'
export type {
  CurrencyInputFormat,
  CurrencyInputPlacement,
  CurrencyInputRoundingMode,
  CurrencyInputSide,
} from '@hamur/ui-core'
export type * from './root/CurrencyInputRoot'
export type * from './input/CurrencyInputInput'
export type * from './symbol/CurrencyInputSymbol'

export * as CurrencyInputRootDataAttributes from './root/CurrencyInputRootDataAttributes'
export * as CurrencyInputInputDataAttributes from './input/CurrencyInputInputDataAttributes'
export * as CurrencyInputSymbolDataAttributes from './symbol/CurrencyInputSymbolDataAttributes'
