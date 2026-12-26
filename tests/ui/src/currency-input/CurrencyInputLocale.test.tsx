import { describe, expect, it, vi } from 'vitest'
import { createRenderer, mockRuntimeLocale } from '#test-utils'
import { Outside, SPECS, outsideText } from './fixtures'

describe('CurrencyInput', () => {
  const { renderToString } = createRenderer()

  describe('server-side rendering', () => {
    it('uses the runtime locale for the amount and symbol only after hydration', async () => {
      mockRuntimeLocale('de-DE')
      const onValueChange = vi.fn()
      const { container, hydrate } = await renderToString(
        <Outside rootProps={{ locale: undefined, defaultValue: '1234.5', onValueChange }} />,
      )
      const amount = () => container.querySelector<HTMLInputElement>('[data-testid="input"]')!
      const symbol = () => container.querySelector('[data-testid="symbol"]')!
      expect(amount().value).toBe(outsideText(SPECS.Amount, '1234.5'))
      expect(symbol()).toHaveAttribute('data-side', 'inline-start')
      await hydrate()
      expect(amount().value).toBe(outsideText({ ...SPECS.Amount, locale: 'de-DE' }, '1234.5'))
      expect(symbol()).toHaveAttribute('data-side', 'inline-end')
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })
})
