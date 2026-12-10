'use client'

import { CurrencyInput as CurrencyInputPrimitive } from '@hamur/ui-react/currency-input'
import {
  currencyInputClassName,
  currencyInputInputClassName,
  currencyInputSymbolClassName,
} from '../styles/currency-input.ts'
import { cn } from '../styles/utils.ts'

function CurrencyInput({ className, ...props }: CurrencyInputPrimitive.Root.Props) {
  return (
    <CurrencyInputPrimitive.Root
      data-slot="currency-input"
      className={cn(currencyInputClassName, className)}
      {...props}
    />
  )
}

function CurrencyInputInput({ className, ...props }: CurrencyInputPrimitive.Input.Props) {
  return (
    <CurrencyInputPrimitive.Input
      data-slot="currency-input-input"
      className={cn(currencyInputInputClassName, className)}
      {...props}
    />
  )
}

function CurrencyInputSymbol({ className, ...props }: CurrencyInputPrimitive.Symbol.Props) {
  return (
    <CurrencyInputPrimitive.Symbol
      data-slot="currency-input-symbol"
      className={cn(currencyInputSymbolClassName, className)}
      {...props}
    />
  )
}

export { CurrencyInput, CurrencyInputInput, CurrencyInputSymbol }
