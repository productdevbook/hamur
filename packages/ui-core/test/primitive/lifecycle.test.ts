import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadKernel } from './kernel'

describe('lifecycle', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  beforeAll(async () => {
    k = await loadKernel()
  })
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  const defineTimed = () =>
    k.kernel.definePrimitive({
      name: 'timed',
      state: () => ({ fired: 0 }),
      api: (context) => ({
        later: () => context.timeout(() => context.set('fired', context.state.fired + 1), 100),
      }),
    })

  it("releases an instance's timers on destroy()", () => {
    const instance = k.kernel.createInstance(defineTimed(), { host: k.testHost.host() })
    instance.api.later()
    expect(vi.getTimerCount()).toBe(1)
    instance.destroy()
    expect(vi.getTimerCount()).toBe(0)
    vi.advanceTimersByTime(200)
    expect(instance.state.fired).toBe(0)
  })

  it('keeps nothing of a timer that fired or was canceled', () => {
    const instance = k.kernel.createInstance(defineTimed(), { host: k.testHost.host() })
    instance.api.later()
    vi.advanceTimersByTime(100)
    expect(instance.state.fired).toBe(1)
    const cancel = instance.api.later() as unknown as () => void
    cancel()
    instance.api.later()
    const clear = vi.spyOn(globalThis, 'clearTimeout')
    instance.destroy()
    expect(clear).toHaveBeenCalledTimes(1)
    clear.mockRestore()
  })

  it('destroys a nested instance with its scope', () => {
    const host = k.testHost.host()
    const outer = k.kernel.createInstance(defineTimed(), { host })
    const inner = k.kernel.createInstance(defineTimed(), { host, scope: outer })
    inner.api.later()
    outer.destroy()
    expect(inner.destroyed).toBe(true)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('releases both when an instance is destroyed inside its own construction, with no microtask', () => {
    const host = k.testHost.host()
    const timed = defineTimed()
    const made: { inner?: { destroyed: boolean } } = {}
    const outer = k.kernel.createInstance(
      k.kernel.definePrimitive({
        name: 'outer',
        api: (context) => {
          const inner = k.kernel.createInstance(timed, { host, scope: context.instance })
          inner.api.later()
          made.inner = inner
          context.instance.destroy()
          context.timeout(() => {}, 100)
          return {}
        },
      }),
      { host },
    )
    void outer.api
    expect(outer.destroyed).toBe(true)
    expect(made.inner?.destroyed).toBe(true)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('applies the `client` stage once, after the reported hydration', () => {
    const client = vi.fn(() => ({ platform: 'mac' }))
    const instance = k.kernel.createInstance(
      k.kernel.definePrimitive({
        name: 'client',
        state: () => ({ platform: 'unknown' }),
        client,
      }),
      { host: k.testHost.host() },
    )
    expect(instance.state.platform).toBe('unknown')
    expect(client).not.toHaveBeenCalled()
    instance.hydrated()
    expect(instance.state.platform).toBe('mac')
    instance.hydrated()
    expect(client).toHaveBeenCalledTimes(1)
  })
  it('keeps its state when kept again after destroy(), with a new api and new timers', () => {
    const instance = k.kernel.createInstance(defineTimed(), { host: k.testHost.host() })
    instance.keep()
    instance.api.later()
    vi.advanceTimersByTime(200)
    expect(instance.state.fired).toBe(1)
    const before = instance.api
    instance.api.later()
    instance.destroy()
    expect(vi.getTimerCount()).toBe(0)
    instance.keep()
    expect(instance.destroyed).toBe(false)
    expect(instance.state.fired).toBe(1)
    expect(instance.api).not.toBe(before)
    instance.api.later()
    vi.advanceTimersByTime(200)
    expect(instance.state.fired).toBe(2)
  })

  describe('commit (rule 8)', () => {
    const defineCommitted = (log: string[], asleep = false) =>
      k.kernel.definePrimitive({
        name: 'committed',
        options: k.kernel.defineOptions({ active: k.kernel.opt.boolean() }),
        state: () => ({ a: 0, b: 0 }),
        asleep: asleep ? (options) => !options.active : undefined,
        api: (context) => {
          log.push(`api committed=${context.instance.committed}`)
          context.onCommit(() => context.set('a', context.state.a + 1))
          context.onCommit(() => context.set('b', context.state.b + 1))
          return {}
        },
      })

    it('runs the hooks in one batch, at each commit', () => {
      const log: string[] = []
      const instance = k.kernel.createInstance(defineCommitted(log), { host: k.testHost.host() })
      void instance.api
      const seen: string[] = []
      instance.watch((tracker) => {
        const { state } = instance.view(tracker)
        seen.push(`${state.a},${state.b}`)
      })
      expect(instance.committed).toBe(false)
      instance.commit()
      expect(instance.committed).toBe(true)
      expect(seen).toEqual(['0,0', '1,1'])
      instance.commit()
      expect(seen).toEqual(['0,0', '1,1', '2,2'])
    })

    it('runs nothing on the server', () => {
      const log: string[] = []
      const instance = k.kernel.createInstance(defineCommitted(log), {
        host: k.testHost.host('server'),
      })
      void instance.api
      instance.commit()
      expect(instance.committed).toBe(false)
      expect(instance.state).toMatchObject({ a: 0, b: 0 })
    })

    it('runs nothing while asleep, and a runtime built after the first commit sees it', () => {
      const log: string[] = []
      const instance = k.kernel.createInstance(defineCommitted(log, true), {
        host: k.testHost.host(),
      })
      instance.commit()
      expect(instance.awake).toBe(false)
      expect(log).toEqual([])
      expect(instance.committed).toBe(true)
      instance.update({ active: true })
      expect(log).toEqual(['api committed=true'])
      expect(instance.state).toMatchObject({ a: 0, b: 0 })
      instance.commit()
      expect(instance.state).toMatchObject({ a: 1, b: 1 })
    })

    it('drops the hooks of a destroyed instance', () => {
      const log: string[] = []
      const instance = k.kernel.createInstance(defineCommitted(log), { host: k.testHost.host() })
      void instance.api
      instance.destroy()
      instance.commit()
      expect(instance.state).toMatchObject({ a: 0, b: 0 })
    })
  })
})
