import { afterEach, describe, it } from 'vitest'
import {
  CurrencyInput,
  CurrencyInputInput,
  CurrencyInputSymbol,
} from '../../solid/currency-input.tsx'
import * as styles from '../../styles/currency-input.ts'
import { cn } from '../../styles/utils.ts'
import {
  currency,
  defaultValue,
  expectCurrencyInput,
  expectTypingRegroups,
  label,
  locale,
} from '../currency-input-fixture.ts'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

const classNames = {
  root: cn(styles.currencyInputClassName, 'mt-7'),
  input: styles.currencyInputInputClassName,
  symbol: styles.currencyInputSymbolClassName,
}

function Example() {
  return (
    <CurrencyInput
      class="mt-7"
      currency={currency}
      locale={locale}
      currencyPlacement="outside"
      defaultValue={defaultValue}
    >
      <CurrencyInputInput aria-label={label} />
      <CurrencyInputSymbol />
    </CurrencyInput>
  )
}

describe('CurrencyInput', () => {
  it('renders the Input and the Symbol with their classes, the amount and the currency', async () => {
    await render(() => <Example />)
    await expectCurrencyInput(classNames)
  })

  it('regroups the amount as a digit is typed', async () => {
    await render(() => <Example />)
    await expectTypingRegroups(interact)
  })
})
