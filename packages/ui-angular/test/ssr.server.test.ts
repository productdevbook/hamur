// @vitest-environment node
/**
 * Renders every composition on the server in Node, which has no DOM of its own: a part that
 * reaches for the page's `document`, `window` or a browser-only API outside the browser fails here.
 */
import { describe, expect, it } from 'vitest'
import { compositions } from './ssr/compositions'
import { appMarkup, serverRender } from './ssr/harness'

const cases = Object.entries(compositions).map(([name, root]) => ({ name, root }))

describe('server rendering in Node', () => {
  it('has no DOM', () => {
    expect(typeof document).toBe('undefined')
    expect(typeof window).toBe('undefined')
  })

  it.each(cases)('$name renders without errors', async ({ root }) => {
    const { html, messages } = await serverRender(root)
    // The platform is destroyed after a macrotask; its teardown must not fail either.
    await new Promise((resolve) => {
      setTimeout(resolve, 10)
    })
    expect(messages).toEqual([])
    expect(appMarkup(html)).not.toBe('')
  })
})
