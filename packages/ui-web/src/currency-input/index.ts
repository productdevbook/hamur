import {
  CURRENCY_INPUT_ROOT_ONLY_PROPS,
  formatCurrencyInput,
  getCurrencyFractionDigits,
  parseCurrencyInput,
} from '@hamur/ui-core'
import {
  currencyInputModel,
  currencyInputPrimitive,
  currencyInputTags,
  warnCurrencyInputInputProps,
  warnCurrencyInputSymbolPlacement,
} from '@hamur/ui-dom/currency-input'
import type { CurrencyView } from '@hamur/ui-dom/currency-input'
import { defineControl } from '../internals/form'
import { formattedControl, formattedForm, formattedRoot } from '../internals/formatted-input'
import { hasChildren } from '../internals/primitive'

type Placement = Parameters<typeof warnCurrencyInputSymbolPlacement>[0]

const parts = defineControl(currencyInputPrimitive, currencyInputTags, {
  formAssociated: true,
  form: formattedForm,
  parts: {
    root: formattedRoot,
    control: formattedControl(CURRENCY_INPUT_ROOT_ONLY_PROPS, warnCurrencyInputInputProps),
    // Warns while the currency is not placed outside; its default content is the symbol.
    symbol: {
      bind(element, instance) {
        let placement: Placement | undefined
        const stopWarning = instance.watch((tracker) => {
          const next = (instance.view(tracker).options as { currencyPlacement: Placement })
            .currencyPlacement
          if (next !== placement) warnCurrencyInputSymbolPlacement((placement = next))
        })
        const first = instance.view(undefined)
        const symbol = currencyInputModel(
          first.state as CurrencyView,
          first.options as never,
        ).symbol
        // A server template's Symbol holds the symbol already: the part keeps it current.
        const stopText =
          hasChildren(element) && element.textContent !== symbol
            ? undefined
            : instance.watch((tracker) => {
                const view = instance.view(tracker)
                const model = currencyInputModel(view.state as CurrencyView, view.options as never)
                if (element.textContent !== model.symbol) element.textContent = model.symbol
              })
        return () => {
          stopWarning()
          stopText?.()
        }
      },
    },
  },
})

/**
 * An amount input formatted in a currency while the user types: `<hamur-currency-input>` around
 * `<hamur-currency-input-control>` (your `<input>`) and `<hamur-currency-input-symbol>`. The root is
 * the form control: it submits the amount under its `name`.
 */
export const CurrencyInput = {
  Root: parts.Root,
  Input: parts.Control,
  Symbol: parts.Symbol,
  format: formatCurrencyInput,
  parse: parseCurrencyInput,
  getFractionDigits: getCurrencyFractionDigits,
}
