import { h } from 'vue'
import { afterEach, describe, it } from 'vitest'
import * as styles from '../../styles/currency-input.ts'
import { cn } from '../../styles/utils.ts'
import { CurrencyInput, CurrencyInputInput, CurrencyInputSymbol } from '../../vue/currency-input'
import {
  currency,
  defaultValue,
  expectCurrencyInput,
  expectTypingRegroups,
  label,
  locale,
} from '../currency-input-fixture.ts'
import { unmountAll } from './mount.ts'
import { render } from './parts.ts'

afterEach(unmountAll)

const classNames = {
  root: cn(styles.currencyInputClassName, 'mt-7'),
  input: styles.currencyInputInputClassName,
  symbol: styles.currencyInputSymbolClassName,
}

const example = () =>
  h(
    CurrencyInput,
    { class: 'mt-7', currency, locale, currencyPlacement: 'outside', defaultValue },
    () => [h(CurrencyInputInput, { 'aria-label': label }), h(CurrencyInputSymbol)],
  )

describe('CurrencyInput', () => {
  it('renders the Input and the Symbol with their classes, the amount and the currency', async () => {
    await render(example)
    await expectCurrencyInput(classNames)
  })

  it('regroups the amount as a digit is typed', async () => {
    await render(example)
    await expectTypingRegroups()
  })
})
