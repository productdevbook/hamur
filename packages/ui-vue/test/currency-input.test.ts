import { createApp, h, nextTick, ref } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { CurrencyInput } from '../src/currency-input'

let cleanup: (() => void) | undefined

afterEach(() => {
  cleanup?.()
  cleanup = undefined
})

function mount(render: () => ReturnType<typeof h>) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp(render)
  app.mount(container)
  cleanup = () => {
    app.unmount()
    container.remove()
  }
  return container
}

function type(input: HTMLInputElement, text: string) {
  for (const data of Array.from(text)) {
    const event = new InputEvent('beforeinput', {
      bubbles: true,
      cancelable: true,
      inputType: 'insertText',
      data,
    })
    if (input.dispatchEvent(event)) {
      input.setRangeText(data, input.selectionStart ?? 0, input.selectionEnd ?? 0, 'end')
      input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data }))
    }
  }
}

describe('CurrencyInput.Root v-model:value', () => {
  it('writes typed amounts to the bound ref and shows the amount the ref is set to', async () => {
    const amount = ref<string | null>(null)
    const changes: Array<string | null> = []
    const container = mount(() =>
      h(
        CurrencyInput.Root,
        {
          currency: 'USD',
          locale: 'en-US',
          value: amount.value,
          'onUpdate:value': (next: string | null) => {
            amount.value = next
          },
          onValueChange: (next: string | null) => changes.push(next),
        },
        () => h(CurrencyInput.Input),
      ),
    )
    await nextTick()
    const input = container.querySelector<HTMLInputElement>('input[type="text"]')!
    expect(input.value).toBe('')

    input.focus()
    type(input, '12')
    await nextTick()
    expect(amount.value).toBe('12')
    expect(changes).toEqual(['1', '12'])
    expect(input.value).toBe('$12')

    input.blur()
    amount.value = '1234.5'
    await nextTick()
    await nextTick()
    expect(input.value).toBe('$1,234.50')
    expect(container.querySelector<HTMLInputElement>('input[type="number"]')!.value).toBe('1234.5')
  })

  it('keeps the bound value when a valueChange listener cancels the change', async () => {
    const amount = ref<string | null>('5')
    const requested: Array<string | null> = []
    const container = mount(() =>
      h(
        CurrencyInput.Root,
        {
          currency: 'USD',
          locale: 'en-US',
          value: amount.value,
          'onUpdate:value': (next: string | null) => {
            amount.value = next
          },
          onValueChange: (next: string | null, details: { cancel(): void }) => {
            requested.push(next)
            details.cancel()
          },
        },
        () => h(CurrencyInput.Input),
      ),
    )
    await nextTick()
    const input = container.querySelector<HTMLInputElement>('input[type="text"]')!
    input.focus()
    expect(input.value).toBe('$5.00')
    input.setSelectionRange(2, 2)
    type(input, '1')
    await nextTick()
    expect(requested).toEqual(['51'])
    expect(amount.value).toBe('5')
    expect(input.value).toBe('$5.00')
  })
})

describe('CurrencyInput.Symbol default slot', () => {
  it('replaces the text with the slot, called with the symbol and the side', async () => {
    const container = mount(() =>
      h(
        CurrencyInput.Root,
        { currency: 'EUR', locale: 'de-DE', currencyPlacement: 'outside', defaultValue: '1' },
        () => [
          h(CurrencyInput.Input),
          h(
            CurrencyInput.Symbol,
            { 'data-testid': 'symbol' },
            {
              default: ({ symbol, side }: { symbol: string; side: string }) => `${symbol}|${side}`,
            },
          ),
        ],
      ),
    )
    await nextTick()
    const symbol = container.querySelector('[data-testid="symbol"]')!
    expect(symbol.textContent).toBe('€|inline-end')
    expect(symbol.getAttribute('data-side')).toBe('inline-end')
    expect(symbol.getAttribute('aria-hidden')).toBe('true')
  })

  it('renders nothing with currencyPlacement="inline"', async () => {
    const container = mount(() =>
      h(CurrencyInput.Root, { currency: 'USD', locale: 'en-US' }, () => [
        h(CurrencyInput.Symbol, { 'data-testid': 'symbol' }),
        h(CurrencyInput.Input),
      ]),
    )
    await nextTick()
    expect(container.querySelector('[data-testid="symbol"]')).toBe(null)
  })
})
