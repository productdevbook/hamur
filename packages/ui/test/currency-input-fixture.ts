import { expect, vi } from 'vitest'

export const label = 'Amount (USD)'

export const currency = 'USD'

export const locale = 'en-US'

export const defaultValue = '1234.5'

export type CurrencyInputClassNames = Record<'root' | 'input' | 'symbol', string>

const sorted = (classes: string) => classes.split(' ').filter(Boolean).toSorted()

const classesOf = (element: Element) => sorted(element.getAttribute('class') ?? '')

function slot(name: string) {
  return document.querySelector<HTMLElement>(`[data-slot="${name}"]`)!
}

/**
 * The composed currency input with `1234.5` and the currency outside: each part's classes (as
 * sets, since Angular writes them one by one), the Input showing `1,234.50` and named by the app,
 * the Symbol in the Root drawing `$` on the locale's start side and hidden from assistive
 * technology, and the hidden input holding the canonical amount.
 */
export async function expectCurrencyInput(classNames: CurrencyInputClassNames) {
  const root = slot('currency-input')
  expect(classesOf(root)).toEqual(sorted(classNames.root))

  const input = slot('currency-input-input') as HTMLInputElement
  expect(input.tagName).toBe('INPUT')
  expect(classesOf(input)).toEqual(sorted(classNames.input))
  expect(input.getAttribute('aria-label')).toBe(label)
  await vi.waitFor(() => expect(input.value).toBe('1,234.50'))

  const symbol = slot('currency-input-symbol')
  expect(classesOf(symbol)).toEqual(sorted(classNames.symbol))
  expect(symbol.parentElement).toBe(root)
  expect(symbol.getAttribute('aria-hidden')).toBe('true')
  expect(symbol.getAttribute('data-side')).toBe('inline-start')
  expect(symbol.textContent).toBe('$')

  const hidden = root.lastElementChild as HTMLInputElement
  expect(hidden).not.toBe(input)
  expect(hidden.getAttribute('aria-hidden')).toBe('true')
  expect(hidden.value).toBe(defaultValue)
}

/** Typing `5` after the `2` of `1,234.50` writes `12,534.50` and the hidden input `12534.5`. */
export async function expectTypingRegroups(type: (action: () => void) => unknown = (a) => a()) {
  const root = slot('currency-input')
  const input = slot('currency-input-input') as HTMLInputElement
  await vi.waitFor(() => expect(input.value).toBe('1,234.50'))
  const event = new InputEvent('beforeinput', {
    bubbles: true,
    cancelable: true,
    inputType: 'insertText',
    data: '5',
  })
  await type(() => {
    input.focus()
    input.setSelectionRange(3, 3)
    input.dispatchEvent(event)
  })
  expect(event.defaultPrevented).toBe(true)
  await vi.waitFor(() => expect(input.value).toBe('12,534.50'))
  await vi.waitFor(() => expect((root.lastElementChild as HTMLInputElement).value).toBe('12534.5'))
}
