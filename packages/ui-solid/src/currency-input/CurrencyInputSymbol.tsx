import { createEffect, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { CurrencyInputSide } from '@hamur/ui-core'
import {
  currencyInputModel,
  currencyInputPrimitive,
  currencyInputTags,
  warnCurrencyInputSymbolPlacement,
} from '@hamur/ui-dom/currency-input'
import type { PartProps } from '../internals/Element'
import { usePart, useRootInstance, useSelect } from '../internals/primitive'
import type { CurrencyInputRootState } from './CurrencyInputRoot'

const symbolOf = (state: any, options: any) => currencyInputModel(state, options).symbol
const placementOf = (_: unknown, options: any) => options.currencyPlacement

/**
 * The currency text drawn outside the input when `currencyPlacement` is `'outside'`, with the
 * side the locale puts it on. Hidden from assistive technology.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Currency Input](https://base-ui.com/react/components/currency-input)
 */
export function CurrencyInputSymbol(props: CurrencyInputSymbolProps): JSX.Element {
  const instance = useRootInstance(currencyInputPrimitive, 'CurrencyInput')
  const symbol = useSelect(instance, symbolOf)
  const placement = useSelect(instance, placementOf)
  createEffect(placement, (next) => warnCurrencyInputSymbolPlacement(next))
  return usePart(
    instance,
    'symbol',
    merge(props, {
      get children() {
        return props.children === undefined ? symbol() : props.children
      },
    }) as never,
    currencyInputTags.symbol,
  )
}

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

export interface CurrencyInputSymbolProps
  extends
    PartProps<CurrencyInputSymbolState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace CurrencyInputSymbol {
  export type State = CurrencyInputSymbolState
  export type Props = CurrencyInputSymbolProps
}
