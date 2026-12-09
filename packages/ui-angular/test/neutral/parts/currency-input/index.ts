import { formatCurrencyInput, getCurrencyFractionDigits, parseCurrencyInput } from '@hamur/ui-core'
import {
  CurrencyInputInput,
  CurrencyInputRoot,
  CurrencyInputSymbol,
} from '../../../../src/currency-input'
import type { PartDef } from '../../renderer'

export const CurrencyInput = {
  Root: {
    kind: 'part',
    directive: CurrencyInputRoot,
    tag: 'div',
    outputs: {
      onValueChange: ['valueChange', (event) => [event.value, event.details]],
      onValueCommitted: ['valueCommitted', (event) => [event.value, event.details]],
      onValueInvalid: ['valueInvalid', (event) => [event.value, event.details]],
    },
  } satisfies PartDef,
  Input: {
    kind: 'part',
    directive: CurrencyInputInput,
    tag: 'input',
    outputs: {},
  } satisfies PartDef,
  Symbol: {
    kind: 'part',
    directive: CurrencyInputSymbol,
    tag: 'span',
    outputs: {},
  } satisfies PartDef,
  format: formatCurrencyInput,
  parse: parseCurrencyInput,
  getFractionDigits: getCurrencyFractionDigits,
}
