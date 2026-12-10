import { Component } from '@angular/core'
import { fireEvent as domFireEvent } from '@testing-library/dom'
import { reset } from '@hamur/ui-utils/warn'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CurrencyInput } from '../src/currency-input'
import { Field } from '../src/field'
import { act, flush, render, screen } from './helpers'

const UNHANDLED_VALUE = /^(?=[^]*CurrencyInput\.Root)(?=[^]*onValueChange)(?=[^]*readOnly)/
const NO_INPUT = /^(?=[^]*CurrencyInput\.Root)(?=[^]*CurrencyInput\.Input)/

function warnings(warn: ReturnType<typeof vi.spyOn>, pattern: RegExp) {
  return warn.mock.calls.filter((args: unknown[]) => pattern.test(String(args[0])))
}

async function flushWarnings() {
  await new Promise((resolve) => {
    setTimeout(resolve, 50)
  })
}

describe('CurrencyInput smoke', () => {
  let warn: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    reset()
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    warn.mockRestore()
  })

  it('draws the Symbol from symbol() and side(), and plain content replaces its text', async () => {
    @Component({
      imports: [CurrencyInput],
      template: `
        <div hamurCurrencyInputRoot currency="USD" locale="en-US" currencyPlacement="outside">
          <span hamurCurrencyInputSymbol #symbol="hamurCurrencyInputSymbol" data-testid="symbol"
            >{{ symbol.symbol() }}|{{ symbol.side() }}</span
          >
          <input hamurCurrencyInputInput />
        </div>
        <div hamurCurrencyInputRoot currency="USD" locale="en-US" currencyPlacement="outside">
          <span hamurCurrencyInputSymbol data-testid="symbol-children">US dollars</span>
          <input hamurCurrencyInputInput />
        </div>
        <div hamurCurrencyInputRoot currency="EUR" locale="de-DE" currencyPlacement="outside">
          <span hamurCurrencyInputSymbol data-testid="symbol-default"></span>
          <input hamurCurrencyInputInput />
        </div>
      `,
    })
    class Host {}
    await render(Host)

    expect(screen.getByTestId('symbol').textContent).toBe('$|inline-start')
    expect(screen.getByTestId('symbol-children').textContent).toBe('US dollars')
    expect(screen.getByTestId('symbol-default').textContent).toBe('€')
    expect(screen.getByTestId('symbol-default')).toHaveAttribute('data-side', 'inline-end')
  })

  it('warns when value is bound without (valueChange) and not readOnly', async () => {
    @Component({
      imports: [CurrencyInput],
      template: `
        <div hamurCurrencyInputRoot currency="USD" locale="en-US" [value]="value">
          <input hamurCurrencyInputInput data-testid="input" />
        </div>
      `,
    })
    class Host {
      value = '12'
    }
    await render(Host)
    await flushWarnings()

    expect((screen.getByTestId('input') as HTMLInputElement).value).toBe('$12.00')
    expect(warnings(warn, UNHANDLED_VALUE)).toHaveLength(1)
  })

  it.each([
    { name: 'with (valueChange)', attributes: '(valueChange)="value = $event.value"' },
    { name: 'readOnly', attributes: 'readOnly' },
  ])('does not warn when value is bound $name', async ({ attributes }) => {
    class Host {
      value: string | null = '12'
    }
    Component({
      imports: [CurrencyInput],
      template: `
        <div hamurCurrencyInputRoot currency="USD" locale="en-US" [value]="value" ${attributes}>
          <input hamurCurrencyInputInput data-testid="input" />
        </div>
      `,
    })(Host)
    await render(Host)
    await flushWarnings()

    expect((screen.getByTestId('input') as HTMLInputElement).value).toBe('$12.00')
    expect(warnings(warn, UNHANDLED_VALUE)).toHaveLength(0)
  })

  it('warns for a Root with no Input one tick after mount, and not for a Root with one', async () => {
    @Component({
      imports: [CurrencyInput],
      template: `
        <div hamurCurrencyInputRoot currency="USD" locale="en-US" data-testid="lonely"></div>
      `,
    })
    class Lonely {}
    @Component({
      imports: [CurrencyInput],
      template: `
        <div hamurCurrencyInputRoot currency="USD" locale="en-US">
          <input hamurCurrencyInputInput />
        </div>
      `,
    })
    class Complete {}

    await render(Complete)
    await flushWarnings()
    expect(warnings(warn, NO_INPUT)).toHaveLength(0)

    await render(Lonely)
    await flushWarnings()
    expect(warnings(warn, NO_INPUT)).toHaveLength(1)
  })

  it('validates the typed amount when the Input loses focus in the same task as the keystroke', async () => {
    @Component({
      imports: [CurrencyInput, Field],
      template: `
        <div hamurFieldRoot name="amount" validationMode="onBlur">
          <div hamurCurrencyInputRoot currency="USD" locale="en-US" min="10">
            <input hamurCurrencyInputInput data-testid="input" />
          </div>
          <div hamurFieldError data-testid="error" match="rangeUnderflow">Too small</div>
        </div>
      `,
    })
    class Host {}
    await render(Host)
    const input = screen.getByTestId('input') as HTMLInputElement
    await act(() => input.focus())
    expect(input).not.toHaveAttribute('aria-invalid')

    domFireEvent(
      input,
      new InputEvent('beforeinput', {
        inputType: 'insertText',
        data: '5',
        bubbles: true,
        cancelable: true,
      }),
    )
    input.blur()
    await flush()

    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByTestId('error').textContent).toBe('Too small')
  })
})
