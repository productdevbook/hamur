import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from './kernel'

async function load() {
  const k = await loadKernel()
  const module = await import('../../src/switch')
  return { ...k, switchPrimitive: module.switchPrimitive }
}

function deferred() {
  let resolve!: () => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<void>((onResolve, onReject) => {
    resolve = onResolve
    reject = onReject
  })
  return { promise, resolve, reject }
}

const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

describe('switchPrimitive: checkedChangeAction', () => {
  let s: Awaited<ReturnType<typeof load>>
  beforeAll(async () => {
    s = await load()
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  const create = (options: Record<string, unknown> = {}) =>
    s.kernel.createInstance(s.switchPrimitive, { host: s.testHost.host(), options })

  it('shows the requested value with data-pending until the promise resolves, then commits it', async () => {
    const run = deferred()
    const instance = create({ checkedChangeAction: () => run.promise })
    const root = s.testHost.render(instance, 'root')
    const thumb = s.testHost.render(instance, 'thumb')
    expect(root.result.attrs['data-pending']).toBe(undefined)
    instance.api.toggle()
    expect(root.result.attrs['aria-checked']).toBe('true')
    expect(root.result.attrs['data-pending']).toBe('')
    expect(thumb.result.attrs['data-pending']).toBe('')
    expect(root.result.state).toMatchObject({ checked: true, pending: true })
    run.resolve()
    await flush()
    expect(root.result.attrs['data-pending']).toBe(undefined)
    expect(thumb.result.attrs['data-pending']).toBe(undefined)
    expect(root.result.attrs['aria-checked']).toBe('true')
    expect(instance.state.checked).toBe(true)
  })

  it('consumes a lazy thenable once per change', async () => {
    const write = vi.fn((resolve: () => void) => resolve())
    // oxlint-disable-next-line unicorn/no-thenable -- the thenable is what the test hands the component
    const lazy = { then: write }
    const instance = create({ checkedChangeAction: () => lazy })
    instance.api.toggle()
    await flush()
    expect(write).toHaveBeenCalledTimes(1)
    expect(instance.state.checked).toBe(true)
    expect(instance.state.pending).toBe(false)
  })

  it('passes the details onCheckedChange received, with a signal', () => {
    const onCheckedChange = vi.fn()
    const checkedChangeAction = vi.fn()
    create({ onCheckedChange, checkedChangeAction }).api.toggle()
    const details = checkedChangeAction.mock.calls[0][1]
    expect(details).toBe(onCheckedChange.mock.calls[0][1])
    expect(details.signal).toBeInstanceOf(AbortSignal)
    expect(details.signal.aborted).toBe(false)
  })

  it('commits a sync action at once and never sets pending', () => {
    const instance = create({ checkedChangeAction: () => 'done' })
    const root = s.testHost.render(instance, 'root')
    const seen: unknown[] = []
    instance.watch((tracker) => {
      seen.push(instance.view(tracker).state.pending)
    })
    instance.api.toggle()
    expect(root.result.attrs['aria-checked']).toBe('true')
    expect(seen).toEqual([false])
  })

  it('rolls back on a rejection, keeps actionError and calls onActionError', async () => {
    const run = deferred()
    const error = new Error('offline')
    const onActionError = vi.fn()
    const report = vi.fn()
    vi.stubGlobal('reportError', report)
    const instance = create({ checkedChangeAction: () => run.promise, onActionError })
    const root = s.testHost.render(instance, 'root')
    instance.api.toggle()
    expect(root.result.attrs['aria-checked']).toBe('true')
    run.reject(error)
    await flush()
    expect(root.result.attrs['aria-checked']).toBe('false')
    expect(root.result.attrs['data-pending']).toBe(undefined)
    expect(root.result.state).toMatchObject({ checked: false, actionError: error })
    expect(onActionError).toHaveBeenCalledWith(error, expect.objectContaining({ reason: 'none' }))
    expect(report).not.toHaveBeenCalled()
  })

  it('reports a failure with reportError without onActionError, and a throw is one too', () => {
    const error = new Error('thrown')
    const report = vi.fn()
    vi.stubGlobal('reportError', report)
    const instance = create({
      checkedChangeAction: () => {
        throw error
      },
    })
    instance.api.toggle()
    expect(instance.state.checked).toBe(false)
    expect(instance.state.actionError).toBe(error)
    expect(report).toHaveBeenCalledWith(error)
  })

  it('clears actionError when the next change starts', async () => {
    vi.stubGlobal('reportError', vi.fn())
    const instance = create({ checkedChangeAction: () => Promise.reject(new Error('no')) })
    instance.api.toggle()
    await flush()
    expect(instance.state.actionError).toBeInstanceOf(Error)
    instance.api.toggle()
    expect(instance.state.actionError).toBe(undefined)
  })

  it('queues a change made while one runs, and a third replaces the waiting one', async () => {
    const runs = [deferred(), deferred(), deferred()]
    const calls: boolean[] = []
    let index = 0
    const instance = create({
      checkedChangeAction: (value: boolean) => {
        calls.push(value)
        return runs[index++].promise
      },
    })
    instance.api.toggle()
    instance.api.toggle()
    instance.api.toggle()
    expect(calls).toEqual([true])
    expect(instance.state.checked).toBe(true)
    expect(instance.state.pending).toBe(true)
    runs[0].resolve()
    await flush()
    expect(calls).toEqual([true, true])
    expect(instance.state.pending).toBe(true)
    runs[1].resolve()
    await flush()
    expect(calls).toEqual([true, true])
    expect(instance.state.pending).toBe(false)
    expect(instance.state.checked).toBe(true)
  })

  it('drops the waiting run when the running one fails', async () => {
    vi.stubGlobal('reportError', vi.fn())
    const first = deferred()
    const calls: boolean[] = []
    const instance = create({
      checkedChangeAction: (value: boolean) => {
        calls.push(value)
        return first.promise
      },
    })
    instance.api.toggle()
    instance.api.toggle()
    expect(instance.state.checked).toBe(false)
    expect(instance.state.pending).toBe(true)
    first.reject(new Error('no'))
    await flush()
    expect(calls).toEqual([true])
    expect(instance.state.pending).toBe(false)
    expect(instance.state.checked).toBe(false)
  })

  it('runs nothing when onCheckedChange cancels', () => {
    const checkedChangeAction = vi.fn()
    const instance = create({
      checkedChangeAction,
      onCheckedChange: (_: boolean, details: { cancel(): void }) => details.cancel(),
    })
    instance.api.toggle()
    expect(checkedChangeAction).not.toHaveBeenCalled()
    expect(instance.state.checked).toBe(false)
    expect(instance.state.pending).toBe(false)
  })

  it('shows the prop after a controlled run settles, whether or not the app updated it', async () => {
    const run = deferred()
    const instance = create({ checked: false, checkedChangeAction: () => run.promise })
    instance.api.toggle()
    expect(instance.state.checked).toBe(true)
    instance.update({ checked: true, checkedChangeAction: () => run.promise })
    expect(instance.state.checked).toBe(true)
    run.resolve()
    await flush()
    expect(instance.state.checked).toBe(true)

    const again = deferred()
    const kept = create({ checked: false, checkedChangeAction: () => again.promise })
    kept.api.toggle()
    expect(kept.state.checked).toBe(true)
    again.resolve()
    await flush()
    expect(kept.state.checked).toBe(false)
  })

  it('aborts the signal on destroy and settles nothing afterwards', async () => {
    const run = deferred()
    const onActionError = vi.fn()
    let signal: AbortSignal | undefined
    const instance = create({
      onActionError,
      checkedChangeAction: (_: boolean, details: { signal: AbortSignal }) => {
        signal = details.signal
        return run.promise
      },
    })
    instance.api.toggle()
    instance.destroy()
    await flush()
    expect(signal!.aborted).toBe(true)
    run.reject(new Error('late'))
    await flush()
    expect(onActionError).not.toHaveBeenCalled()
    expect(instance.state.pending).toBe(false)
    expect(instance.state.checked).toBe(false)
  })

  it('aborts the signal on a second destroy, after it was kept again', async () => {
    const signals: AbortSignal[] = []
    const instance = create({
      checkedChangeAction: (_: boolean, details: { signal: AbortSignal }) => {
        signals.push(details.signal)
        return new Promise(() => {})
      },
    })
    instance.keep()
    instance.api.toggle()
    instance.destroy()
    await flush()
    instance.keep()
    instance.api.toggle()
    instance.destroy()
    instance.keep()
    await flush()
    expect(signals.map((signal) => signal.aborted)).toEqual([true, false])
    instance.destroy()
    await flush()
    expect(signals.map((signal) => signal.aborted)).toEqual([true, true])
  })

  it('writes the value at once without an action', () => {
    const instance = create()
    instance.api.toggle()
    expect(instance.state.checked).toBe(true)
    expect(instance.state.pending).toBe(false)
  })
})
