import { mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import CurrencyInputFixture from './fixtures/CurrencyInputFixture.svelte'

const cleanups: (() => void)[] = []
afterEach(() => cleanups.splice(0).forEach((cleanup) => cleanup()))

async function flush() {
  await tick()
  await tick()
}

async function render(props: Record<string, unknown> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = mount(CurrencyInputFixture, { target: container, props })
  cleanups.push(() => {
    unmount(app)
    container.remove()
  })
  await flush()
  return {
    root: container.querySelector<HTMLElement>('[data-testid="root"]')!,
    input: container.querySelector<HTMLInputElement>('[data-testid="input"]')!,
    hidden: container.querySelector<HTMLInputElement>('input[type="number"]')!,
    symbol: () => container.querySelector<HTMLElement>('[data-testid="symbol"]'),
  }
}

function typeAt(input: HTMLInputElement, offset: number, data: string) {
  input.setSelectionRange(offset, offset)
  const event = new InputEvent('beforeinput', {
    inputType: 'insertText',
    data,
    bubbles: true,
    cancelable: true,
  })
  input.dispatchEvent(event)
}

describe('Svelte CurrencyInput', () => {
  it('renders the formatted first text with the caret at its end and the canonical form value', async () => {
    const { root, input, hidden } = await render({ rootProps: { defaultValue: '1234.5' } })

    expect(input.value).toBe('$1,234.50')
    expect(input.selectionStart).toBe(input.value.length)
    expect(hidden.value).toBe('1234.5')
    expect(root.hasAttribute('data-filled')).toBe(true)
  })

  it('reports a digit typed after the integer and puts it in the form value', async () => {
    const onValueChange = vi.fn()
    const { input, hidden } = await render({ rootProps: { defaultValue: '12', onValueChange } })

    input.focus()
    expect(input.value).toBe('$12.00')
    typeAt(input, 3, '3')
    await flush()

    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('123')
    expect(onValueChange.mock.calls[0][1].reason).toBe('input-change')
    expect(hidden.value).toBe('123')
    expect(input.value).toBe('$123.00')
  })

  it('calls the Symbol children snippet with the state', async () => {
    const { symbol } = await render({
      symbol: true,
      drawSymbol: true,
      rootProps: { currencyPlacement: 'outside', defaultValue: '-1' },
    })

    expect(symbol()?.textContent).toBe('$|inline-start|true')
    expect(symbol()?.getAttribute('aria-hidden')).toBe('true')
  })

  it('renders no Symbol with the inline placement', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { symbol, input } = await render({ symbol: true, rootProps: { defaultValue: '1' } })

    expect(symbol()).toBe(null)
    expect(input.value).toBe('$1.00')
    expect(warn).toHaveBeenCalled()
  })
})
