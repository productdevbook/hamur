import { afterEach, describe, it } from 'vitest'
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
import CurrencyInputFixture from './fixtures/CurrencyInputFixture.svelte'
import { interact, mount, unmountAll } from './mount.ts'

afterEach(unmountAll)

const classNames = {
  root: cn(styles.currencyInputClassName, 'mt-7'),
  input: styles.currencyInputInputClassName,
  symbol: styles.currencyInputSymbolClassName,
}

const props = { label, currency, locale, defaultValue }

describe('CurrencyInput', () => {
  it('renders the Input and the Symbol with their classes, the amount and the currency', async () => {
    await mount(CurrencyInputFixture, props)
    await expectCurrencyInput(classNames)
  })

  it('regroups the amount as a digit is typed', async () => {
    await mount(CurrencyInputFixture, props)
    await expectTypingRegroups(interact)
  })
})
