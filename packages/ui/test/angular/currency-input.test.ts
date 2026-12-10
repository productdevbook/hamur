import '@angular/compiler'
import { Component } from '@angular/core'
import { afterEach, describe, it } from 'vitest'
import {
  CurrencyInput,
  CurrencyInputInput,
  CurrencyInputSymbol,
} from '../../angular/currency-input/currency-input.ts'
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
import { flush, render, unmountAll } from './render.ts'

afterEach(unmountAll)

const classNames = {
  root: cn(styles.currencyInputClassName, 'mt-7'),
  input: styles.currencyInputInputClassName,
  symbol: styles.currencyInputSymbolClassName,
}

@Component({
  imports: [CurrencyInput, CurrencyInputInput, CurrencyInputSymbol],
  template: `
    <div
      uiCurrencyInput
      [currency]="currency"
      [locale]="locale"
      currencyPlacement="outside"
      [defaultValue]="defaultValue"
      [class]="'mt-7'"
    >
      <input uiCurrencyInputInput [attr.aria-label]="label" />
      <span uiCurrencyInputSymbol></span>
    </div>
  `,
})
class Example {
  readonly label = label
  readonly currency = currency
  readonly locale = locale
  readonly defaultValue = defaultValue
}

async function type(action: () => void) {
  action()
  await flush()
}

describe('CurrencyInput', () => {
  it('renders the Input and the Symbol with their classes, the amount and the currency', async () => {
    await render(Example)
    await flush()
    await expectCurrencyInput(classNames)
  })

  it('regroups the amount as a digit is typed', async () => {
    await render(Example)
    await flush()
    await expectTypingRegroups(type)
  })
})
