import { beforeAll, describe, expect, it } from 'vitest'
import { loadKernel } from './kernel'

async function loadProviders() {
  const k = await loadKernel()
  const direction = await import('../../src/direction')
  const csp = await import('../../src/csp')
  return { ...k, direction, csp }
}

describe('directionProviderPrimitive and cspProviderPrimitive', () => {
  let s: Awaited<ReturnType<typeof loadProviders>>
  beforeAll(async () => {
    s = await loadProviders()
  })

  it('have options, no slot and no tag', () => {
    expect(Object.keys(s.direction.directionProviderPrimitive.slots)).toEqual([])
    expect(Object.keys(s.csp.cspProviderPrimitive.slots)).toEqual([])
    expect(s.direction.directionProviderTags).toEqual({})
    expect(s.csp.cspProviderTags).toEqual({})
    expect(s.direction.directionProviderPrimitive.options.direction).toMatchObject({
      kind: 'enum',
      values: ['ltr', 'rtl'],
      default: 'ltr',
    })
    expect(s.csp.cspProviderPrimitive.options.nonce).toMatchObject({ kind: 'string' })
    expect(s.csp.cspProviderPrimitive.options.disableStyleElements).toMatchObject({
      kind: 'boolean',
      default: false,
    })
  })

  it.each([
    { name: 'no direction', options: {}, direction: 'ltr' },
    { name: 'rtl', options: { direction: 'rtl' as const }, direction: 'rtl' },
  ])('resolves $name on the server and in the browser', ({ options, direction }) => {
    for (const env of ['server', 'browser'] as const) {
      const instance = s.kernel.createInstance(s.direction.directionProviderPrimitive, {
        host: s.testHost.host(env),
        options,
      })
      expect(instance.options.direction).toBe(direction)
    }
  })

  it('notifies a reader of the direction once per change, not for an equal update', () => {
    const instance = s.kernel.createInstance(s.direction.directionProviderPrimitive, {
      host: s.testHost.host(),
      options: {},
    })
    const read: string[] = []
    const stop = instance.watch((tracker) => read.push(instance.view(tracker).options.direction))
    expect(read).toEqual(['ltr'])
    instance.update({ direction: 'rtl' })
    instance.update({ direction: 'rtl' })
    expect(read).toEqual(['ltr', 'rtl'])
    instance.update({})
    expect(read).toEqual(['ltr', 'rtl', 'ltr'])
    stop()
  })

  it('notifies a reader of one CSP option only for that option', () => {
    const instance = s.kernel.createInstance(s.csp.cspProviderPrimitive, {
      host: s.testHost.host(),
      options: {},
    })
    const nonces: (string | undefined)[] = []
    const stop = instance.watch((tracker) => nonces.push(instance.view(tracker).options.nonce))
    instance.update({ disableStyleElements: true })
    expect(instance.options.disableStyleElements).toBe(true)
    expect(nonces).toEqual([undefined])
    instance.update({ nonce: 'n', disableStyleElements: true })
    expect(nonces).toEqual([undefined, 'n'])
    stop()
  })
})
