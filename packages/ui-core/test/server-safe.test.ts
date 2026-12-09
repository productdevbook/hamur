import { describe, expect, it } from 'vitest'

// Every module is imported with no `window`, `document` or `navigator`, as on a server.
const modules = import.meta.glob('../src/**/*.ts')

describe('core modules import in Node without a DOM', () => {
  it('has no DOM globals', () => {
    expect(typeof window).toBe('undefined')
    expect(typeof document).toBe('undefined')
  })

  it('finds the modules', () => {
    expect(Object.keys(modules).length).toBeGreaterThan(20)
  })

  it.each(Object.entries(modules).map(([path, load]) => ({ path, load })))(
    '$path',
    async ({ load }) => {
      await expect(load()).resolves.toBeDefined()
    },
  )
})
