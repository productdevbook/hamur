'use client'
import * as React from 'react'
import type { CurrencyInputSide } from '@hamur/ui-core'
import {
  currencyInputModel,
  currencyInputPrimitive,
  currencyInputTags,
  warnCurrencyInputSymbolPlacement,
} from '@hamur/ui-dom/currency-input'
import type { BaseUIComponentProps } from '../../internals/types'
import { instanceContext, usePart, useRootInstance, useSelect } from '../../internals/primitive'
import type { CurrencyInputRootState } from '../root/CurrencyInputRoot'

const RootContext = instanceContext(currencyInputPrimitive)
const symbolOf = (state: any, options: any) => currencyInputModel(state, options).symbol
const placementOf = (_: unknown, options: any) => options.currencyPlacement

/**
 * The currency text drawn outside the input when `currencyPlacement` is `'outside'`, with the
 * side the locale puts it on. Hidden from assistive technology.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Currency Input](https://base-ui.com/react/components/currency-input)
 */
export const CurrencyInputSymbol = function CurrencyInputSymbol(props: CurrencyInputSymbol.Props) {
  const instance = useRootInstance(RootContext, 'CurrencyInput')
  const symbol = useSelect(instance, symbolOf)
  const placement = useSelect(instance, placementOf)
  React.useEffect(() => {
    warnCurrencyInputSymbolPlacement(placement)
  }, [placement])
  const children = props.children === undefined ? symbol : props.children
  return usePart(instance, 'symbol', { ...props, children }, currencyInputTags.symbol)
} as unknown as React.ForwardRefExoticComponent<
  Omit<CurrencyInputSymbol.Props, 'ref'> & React.RefAttributes<HTMLSpanElement>
>

export interface CurrencyInputSymbolState extends CurrencyInputRootState {
  /**
   * The currency text, such as `'$'` or `'€'`.
   */
  symbol: string
  /**
   * The side of the amount the locale puts the currency on, in logical order.
   */
  side: CurrencyInputSide
}

export interface CurrencyInputSymbolProps extends BaseUIComponentProps<
  'span',
  CurrencyInputSymbolState
> {}

export namespace CurrencyInputSymbol {
  export type State = CurrencyInputSymbolState
  export type Props = CurrencyInputSymbolProps
}
