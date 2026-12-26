import { describe, expect, it } from 'vitest'
import { NumberField } from '@base-ui/react/number-field'
import { createRenderer, mockRuntimeLocale } from '#test-utils'

describe('NumberField', () => {
  const { renderToString } = createRenderer()

  describe('server-side rendering', () => {
    it('uses the runtime locale for the initial value only after hydration', async () => {
      mockRuntimeLocale('de-DE')
      const { container, hydrate } = await renderToString(
        <NumberField.Root defaultValue={1234.5}>
          <NumberField.Input aria-label="Amount" />
        </NumberField.Root>,
      )
      const amount = () => container.querySelector<HTMLInputElement>('input[type="text"]')!
      expect(amount().value).toBe('1,234.5')
      await hydrate()
      expect(amount().value).toBe('1.234,5')
    })
  })
})
