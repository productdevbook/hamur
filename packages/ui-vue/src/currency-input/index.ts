import { watch, onMounted } from 'vue'
import {
  CURRENCY_INPUT_ROOT_ONLY_PROPS,
  formatCurrencyInput,
  getCurrencyFractionDigits,
  parseCurrencyInput,
} from '@hamur/ui-core'
import type {
  CurrencyInputChangeEventDetails,
  CurrencyInputCommitEventDetails,
  CurrencyInputFormat,
  CurrencyInputInvalidEventDetails,
  CurrencyInputPlacement,
  CurrencyInputRootState,
  CurrencyInputRoundingMode,
  CurrencyInputSide,
  CurrencyInputSymbolState,
} from '@hamur/ui-core'
import {
  currencyInputPrimitive,
  currencyInputTags,
  warnCurrencyInputInputProps,
  warnCurrencyInputSymbolPlacement,
} from '@hamur/ui-dom/currency-input'
import { formattedInputLife, formattedInputRoot } from '../formatted-input'
import { createParts, useOption } from '../primitive'
import type { PartLife } from '../primitive'

export { formatCurrencyInput, parseCurrencyInput, getCurrencyFractionDigits }
export type {
  CurrencyInputFormat,
  CurrencyInputPlacement,
  CurrencyInputRootState,
  CurrencyInputRoundingMode,
  CurrencyInputSide,
  CurrencyInputSymbolState,
}
export type CurrencyInputInputState = CurrencyInputRootState
export type CurrencyInputRootChangeEventDetails = CurrencyInputChangeEventDetails
export type CurrencyInputRootCommitEventDetails = CurrencyInputCommitEventDetails
export type CurrencyInputRootInvalidEventDetails = CurrencyInputInvalidEventDetails

/** Warns of a Symbol while the currency is not placed outside; its default content is the symbol. */
const symbolLife: PartLife = (instance) => {
  const placement = useOption(instance, (_, options) => options.currencyPlacement)
  onMounted(() => warnCurrencyInputSymbolPlacement(placement.value))
  watch(placement, warnCurrencyInputSymbolPlacement, { flush: 'post' })
  return {
    children: (slot) =>
      slot
        ? ({ state }) => slot({ symbol: state.symbol, side: state.side } as never)
        : ({ state }) => [state.symbol] as never,
  }
}

// The Input's `type` is refused with a warning.
const controlLife = formattedInputLife(
  [...CURRENCY_INPUT_ROOT_ONLY_PROPS, 'type'],
  warnCurrencyInputInputProps,
)
controlLife.props = { type: String }

const parts = createParts(currencyInputPrimitive, currencyInputTags, formattedInputRoot, {
  control: controlLife,
  symbol: symbolLife,
})

/**
 * Groups the currency input and its symbol, holds the amount, and renders the hidden input the
 * form submits. Renders a `<div>` element.
 */
export const CurrencyInputRoot = parts.Root

/**
 * The text input that shows the amount formatted while the user types. It is the field's
 * labelled control; its value is the Root's. Renders an `<input>` element.
 */
export const CurrencyInputInput = parts.Control

/**
 * The currency text drawn outside the input when `currencyPlacement` is `'outside'`, with the
 * side the locale puts it on. Its default scoped slot (`{ symbol, side }`) replaces the text.
 * Hidden from assistive technology. Renders a `<span>` element.
 */
export const CurrencyInputSymbol = parts.Symbol

export const CurrencyInput = {
  Root: CurrencyInputRoot,
  Input: CurrencyInputInput,
  Symbol: CurrencyInputSymbol,
  format: formatCurrencyInput,
  parse: parseCurrencyInput,
  getFractionDigits: getCurrencyFractionDigits,
}
