import { describe, expect, it } from 'vitest'
import { createRenderer, mockRuntimeLocale } from '#test-utils'
import { TestSplitter, percentText } from './fixtures'

describe('Splitter', () => {
  const { renderToString } = createRenderer()

  describe('server-side rendering', () => {
    it('uses the runtime locale for the separator only after hydration', async () => {
      mockRuntimeLocale('de-DE')
      const { container, hydrate } = await renderToString(
        <TestSplitter rootProps={{ defaultValue: { a: 30, b: 70 } }} />,
      )
      const line = () => container.querySelector('[role="separator"]')!
      expect(line()).toHaveAttribute('aria-valuetext', percentText(30, 'en-US'))
      await hydrate()
      expect(line()).toHaveAttribute('aria-valuetext', percentText(30, 'de-DE'))
    })
  })
})
