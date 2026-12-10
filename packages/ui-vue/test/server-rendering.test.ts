import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToString } from './upstream/helpers'
import { compositions } from './server/compositions'
import { showcaseExamples } from './server/showcase'

// BN-175: every ported part renders with `vue/server-renderer` and hydrates under `createSSRApp`
// with no mismatch. `hydrate` rejects on one: Vue's own check (text, nodes, class, style, the known
// HTML attributes) and every other attribute of the hydration render (`aria-*`, `data-*`), which
// Vue does not compare. `test/server-rendering.node.test.ts` renders the same trees without a DOM.
describe('server rendering', () => {
  let warn: ReturnType<typeof vi.spyOn>
  let error: ReturnType<typeof vi.spyOn>
  beforeEach(() => {
    warn = vi.spyOn(console, 'warn')
    error = vi.spyOn(console, 'error')
  })
  afterEach(() => {
    warn.mockRestore()
    error.mockRestore()
  })

  it('reads every showcase example', () => {
    expect(showcaseExamples.length).toBeGreaterThanOrEqual(20)
  })

  it.each([...compositions, ...showcaseExamples])(
    '$name: hydrates the server markup without a mismatch',
    async ({ render }) => {
      const { hydrate, html } = await renderToString(render)
      expect(html).not.toBe('')

      await hydrate()

      expect(warn).not.toHaveBeenCalled()
      expect(error).not.toHaveBeenCalled()
    },
  )
})
