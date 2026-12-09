import { omit } from 'solid-js'
import { CurrencyInput as CurrencyInputPrimitive } from '@hamur/ui-solid/currency-input'
import type {
  CurrencyInputInputProps,
  CurrencyInputRootProps,
  CurrencyInputSymbolProps,
} from '@hamur/ui-solid/currency-input'
import {
  currencyInputClassName,
  currencyInputInputClassName,
  currencyInputSymbolClassName,
} from '../styles/currency-input.ts'
import { cn } from '../styles/utils.ts'

function CurrencyInput(props: CurrencyInputRootProps) {
  const rest = omit(props, 'class')
  return (
    <CurrencyInputPrimitive.Root
      data-slot="currency-input"
      class={cn(currencyInputClassName, props.class)}
      {...rest}
    />
  )
}

function CurrencyInputInput(props: CurrencyInputInputProps) {
  const rest = omit(props, 'class')
  return (
    <CurrencyInputPrimitive.Input
      data-slot="currency-input-input"
      class={cn(currencyInputInputClassName, props.class)}
      {...rest}
    />
  )
}

function CurrencyInputSymbol(props: CurrencyInputSymbolProps) {
  const rest = omit(props, 'class')
  return (
    <CurrencyInputPrimitive.Symbol
      data-slot="currency-input-symbol"
      class={cn(currencyInputSymbolClassName, props.class)}
      {...rest}
    />
  )
}

export { CurrencyInput, CurrencyInputInput, CurrencyInputSymbol }
