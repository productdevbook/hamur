import { describe, expect, it, vi } from 'vitest'
import { browserModule } from '../src/browser-module'

describe('browserModule', () => {
  it('is idle and does not load until asked', () => {
    const load = vi.fn(async () => 'module')
    const lazy = browserModule(load)
    expect(lazy.state).toBe('idle')
    expect(lazy.module).toBeUndefined()
    expect(load).not.toHaveBeenCalled()
  })

  it('is loading while the module loads', () => {
    const lazy = browserModule(() => new Promise<string>(() => {}))
    void lazy.load()
    expect(lazy.state).toBe('loading')
    expect(lazy.module).toBeUndefined()
  })

  it('is ready with the module, loaded once', async () => {
    const load = vi.fn(async () => 'module')
    const lazy = browserModule(load)
    await expect(Promise.all([lazy.load(), lazy.load()])).resolves.toEqual(['module', 'module'])
    expect(lazy.state).toBe('ready')
    expect(lazy.module).toBe('module')
    await expect(lazy.load()).resolves.toBe('module')
    expect(load).toHaveBeenCalledTimes(1)
  })

  it('is failed after a rejection, which is not retried', async () => {
    const error = new Error('offline')
    const load = vi.fn(async (): Promise<string> => {
      throw error
    })
    const lazy = browserModule(load)
    await expect(lazy.load()).rejects.toBe(error)
    await expect(lazy.load()).rejects.toBe(error)
    expect(lazy.state).toBe('failed')
    expect(lazy.module).toBeUndefined()
    expect(load).toHaveBeenCalledTimes(1)
  })

  it('counts a load that throws before it returns a promise as failed', async () => {
    const lazy = browserModule((): Promise<string> => {
      throw new Error('no import')
    })
    await expect(lazy.load()).rejects.toThrow('no import')
    expect(lazy.state).toBe('failed')
  })
})
