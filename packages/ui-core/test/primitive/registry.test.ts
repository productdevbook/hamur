import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from './kernel'
import { defineTestPrimitive } from './fixture'

describe('the instance registry', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  const cleanups: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
  })
  afterEach(() => {
    for (const cleanup of cleanups.splice(0)) cleanup()
  })

  const create = (env: 'server' | 'browser' = 'browser') => {
    const instance = k.kernel.createInstance(defineTestPrimitive(k.kernel), {
      host: k.testHost.host(env),
    })
    cleanups.push(() => instance.destroy())
    return instance
  }
  const watch = () => {
    const watcher = { kept: vi.fn(), changed: vi.fn(), destroyed: vi.fn() }
    cleanups.push(k.kernel.watchInstances(watcher))
    return watcher
  }

  it('announces each kept instance and its destroy()', () => {
    const watcher = watch()
    const instance = create()
    expect(watcher.kept).not.toHaveBeenCalled()
    instance.keep()
    expect(watcher.kept).toHaveBeenCalledWith(instance)
    instance.destroy()
    expect(watcher.destroyed).toHaveBeenCalledWith(instance)
  })

  it('announces to a watcher started late an instance kept before it', () => {
    const instance = create()
    instance.keep()
    const watcher = watch()
    expect(watcher.kept).toHaveBeenCalledTimes(1)
    expect(watcher.kept).toHaveBeenCalledWith(instance)
  })

  it('shares the registry with another copy of the kernel', async () => {
    const other = await loadKernel()
    const watcher = { kept: vi.fn() }
    cleanups.push(other.kernel.watchInstances(watcher))
    const instance = create()
    instance.keep()
    expect(watcher.kept).toHaveBeenCalledWith(instance)
  })

  it('never announces an instance built for the server', () => {
    const watcher = watch()
    const instance = create('server')
    instance.keep()
    instance.api.toggle()
    instance.destroy()
    expect(watcher.kept).not.toHaveBeenCalled()
    expect(watcher.changed).not.toHaveBeenCalled()
    expect(watcher.destroyed).not.toHaveBeenCalled()
  })

  it('announces a change with its details, and calls no watcher once none is registered', () => {
    const watcher = { changed: vi.fn() }
    const unwatch = k.kernel.watchInstances(watcher)
    const instance = create()
    instance.keep()
    instance.api.toggle()
    expect(watcher.changed).toHaveBeenCalledTimes(1)
    const [seen, key, value, details] = watcher.changed.mock.calls[0]
    expect([seen, key, value, details.reason]).toEqual([instance, 'checked', true, 'none'])
    unwatch()
    instance.api.toggle()
    expect(watcher.changed).toHaveBeenCalledTimes(1)
  })

  it("gives changes made through as('agent') the source 'agent', and others 'user'", () => {
    const onCheckedChange = vi.fn()
    const instance = create()
    instance.update({ onCheckedChange })
    instance.as('agent').toggle()
    instance.api.toggle()
    expect(onCheckedChange.mock.calls.map(([, details]) => details.source)).toEqual([
      'agent',
      'user',
    ])
  })
})
