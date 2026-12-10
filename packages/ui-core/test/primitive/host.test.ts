import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { loadKernel } from './kernel'
import { defineTestPrimitive } from './fixture'

describe('host and asleep instances', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  beforeAll(async () => {
    k = await loadKernel()
  })
  afterEach(() => {
    const globals = globalThis as Record<string, unknown>
    delete globals.document
    delete globals.window
  })

  it("reads no DOM when built with `host: { env: 'server' }` in a process that defines `document`", () => {
    const reads: string[] = []
    for (const name of ['document', 'window']) {
      Object.defineProperty(globalThis, name, {
        configurable: true,
        get() {
          reads.push(name)
          return {}
        },
      })
    }
    expect(typeof document).toBe('object')
    reads.length = 0
    const instance = k.kernel.createInstance(defineTestPrimitive(k.kernel), {
      host: k.testHost.host('server'),
      options: { defaultChecked: true },
    })
    instance.part('root').evaluate()
    instance.part('item', { key: 1 }).evaluate({ key: 1 })
    instance.api.toggle()
    instance.api.highlight(1)
    instance.update({ disabled: true })
    instance.part('root').evaluate()
    instance.destroy()
    expect(reads).toEqual([])
  })

  const defineSleepy = () => defineTestPrimitive(k.kernel, new Map(), { sleepy: true })

  it('builds no subscription while asleep, and renders the initial values', () => {
    const before = k.stats.subscriptions
    const instance = k.kernel.createInstance(defineSleepy(), {
      host: k.testHost.host(),
      options: { defaultChecked: true },
    })
    const root = k.testHost.render(instance, 'root')
    const items = [0, 1, 2].map((key) => k.testHost.render(instance, 'item', { key }))
    expect(instance.awake).toBe(false)
    expect(k.stats.subscriptions - before).toBe(0)
    expect(root.result.attrs['aria-checked']).toBe('true')
    expect(items[0].result.attrs['data-highlighted']).toBe(undefined)
  })

  it('wakes on the first api call, which is then handled as on an awake instance', () => {
    const before = k.stats.subscriptions
    const instance = k.kernel.createInstance(defineSleepy(), { host: k.testHost.host() })
    const root = k.testHost.render(instance, 'root')
    instance.update({ disabled: false })
    expect(instance.awake).toBe(false)
    instance.api.toggle()
    expect(instance.awake).toBe(true)
    expect(k.stats.subscriptions - before).toBe(1)
    expect(instance.state.checked).toBe(true)
    expect(root.result.attrs['aria-checked']).toBe('true')
    instance.api.toggle()
    expect(root.result.attrs['aria-checked']).toBe('false')
  })

  it('wakes on options for which `asleep` returns false', () => {
    const instance = k.kernel.createInstance(defineSleepy(), { host: k.testHost.host() })
    instance.update({ disabled: true })
    expect(instance.awake).toBe(false)
    instance.update({ active: true })
    expect(instance.awake).toBe(true)
  })

  it('starts awake when `asleep` returns false for the first options', () => {
    const instance = k.kernel.createInstance(defineSleepy(), {
      host: k.testHost.host(),
      options: { active: true },
    })
    expect(instance.awake).toBe(true)
  })
})
