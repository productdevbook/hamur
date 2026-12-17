import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from './kernel'

async function load() {
  const k = await loadKernel()
  const button = await import('../../src/button')
  const action = await import('../../src/action')
  action.enableActions()
  const { kernel } = k
  const amount = kernel.definePrimitive({
    name: 'amount',
    options: kernel.defineOptions({
      value: kernel.opt.lazyAction(
        kernel.opt.value<number>({ controlled: true, default: 0 }),
        'committed',
      ),
      valueCommittedAction: kernel.opt.value<(value: number, details: any) => unknown>({
        action: true,
      }),
      onActionError: kernel.opt.value<(error: unknown, details: any) => void>(),
    }),
    api: (context) => ({
      move: (value: number) => context.change('value', value, { reason: 'none' }),
      commit: (value: number, details: object = { reason: 'none' }) =>
        context.change('value', value, {
          reason: 'none',
          event: undefined,
          shared: details as never,
          commit: true,
        }),
    }),
    slots: (slot) => ({
      root: slot({
        state: (state: any) => ({
          value: state.value,
          pending: state.pending,
          actionError: state.actionError,
        }),
      }),
    }),
  })
  return { ...k, amount, buttonPrimitive: button.buttonPrimitive }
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

describe('a committed action', () => {
  let s: Awaited<ReturnType<typeof load>>
  beforeAll(async () => {
    s = await load()
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  const create = (options: Record<string, unknown> = {}) =>
    s.kernel.createInstance(s.amount, { host: s.testHost.host(), options }) as any

  it('writes the value as it changes and is pending from the commit until the promise resolves', async () => {
    const run = deferred()
    const instance = create({ valueCommittedAction: () => run.promise })
    instance.api.move(3)
    expect(instance.state.value).toBe(3)
    expect(instance.state.pending).toBe(false)
    instance.api.commit(3)
    expect(instance.state.value).toBe(3)
    expect(instance.state.pending).toBe(true)
    run.resolve()
    await flush()
    expect(instance.state.pending).toBe(false)
    expect(instance.state.value).toBe(3)
  })

  it('passes the commit details with a signal', () => {
    const action = vi.fn()
    const instance = create({ valueCommittedAction: action })
    const details = { reason: 'drag' }
    instance.api.move(2)
    instance.api.commit(2, details)
    expect(action).toHaveBeenCalledTimes(1)
    expect(action.mock.calls[0][0]).toBe(2)
    expect(action.mock.calls[0][1]).toBe(details)
    expect(action.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal)
  })

  it('writes back the value before the first change on a rejection, and calls onActionError', async () => {
    const run = deferred()
    const error = new Error('offline')
    const onActionError = vi.fn()
    const instance = create({ valueCommittedAction: () => run.promise, onActionError })
    instance.api.move(1)
    instance.api.move(5)
    instance.api.commit(5)
    run.reject(error)
    await flush()
    expect(instance.state.value).toBe(0)
    expect(instance.state.pending).toBe(false)
    expect(instance.state.actionError).toBe(error)
    expect(onActionError).toHaveBeenCalledWith(error, expect.anything())
  })

  it('writes back the value of the last success after a later rejection', async () => {
    const runs = [deferred(), deferred()]
    let calls = 0
    const instance = create({
      valueCommittedAction: () => runs[calls++].promise,
      onActionError: () => {},
    })
    instance.api.move(4)
    instance.api.commit(4)
    runs[0].resolve()
    await flush()
    instance.api.move(9)
    instance.api.commit(9)
    runs[1].reject(new Error('offline'))
    await flush()
    expect(instance.state.value).toBe(4)
  })

  it('writes nothing back while the value is controlled', async () => {
    const run = deferred()
    const instance = create({ value: 7, valueCommittedAction: () => run.promise })
    instance.api.move(8)
    instance.api.commit(8)
    run.reject(new Error('offline'))
    vi.stubGlobal('reportError', vi.fn())
    await flush()
    expect(instance.state.value).toBe(7)
  })

  it('runs nothing without an action, and commit tells so', () => {
    const instance = create()
    instance.api.move(2)
    expect(instance.api.commit(2)).toBe(false)
    expect(instance.state.value).toBe(2)
  })
})

describe('a click action', () => {
  let s: Awaited<ReturnType<typeof load>>
  beforeAll(async () => {
    s = await load()
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  const create = (options: Record<string, unknown> = {}) =>
    s.kernel.createInstance(s.buttonPrimitive, { host: s.testHost.host(), options }) as any

  it('is pending and aria-disabled until the promise resolves, and holds the user handlers', async () => {
    const run = deferred()
    const instance = create({ clickAction: () => run.promise })
    const root = s.testHost.render(instance, 'root')
    expect(root.result.attrs['aria-disabled']).toBe(undefined)
    instance.api.click(new Event('click'))
    expect(root.result.attrs['data-pending']).toBe('')
    expect(root.result.attrs['aria-disabled']).toBe('true')
    expect(root.result.attrs.disabled).toBe(undefined)
    expect(root.result.state).toMatchObject({ disabled: false, pending: true })
    run.resolve()
    await flush()
    expect(root.result.attrs['data-pending']).toBe(undefined)
    expect(root.result.attrs['aria-disabled']).toBe(undefined)
  })

  it('ignores a click made while one runs', async () => {
    const run = deferred()
    const action = vi.fn(() => run.promise)
    const instance = create({ clickAction: action })
    instance.api.click(new Event('click'))
    instance.api.click(new Event('click'))
    expect(action).toHaveBeenCalledTimes(1)
    run.resolve()
    await flush()
    instance.api.click(new Event('click'))
    expect(action).toHaveBeenCalledTimes(2)
  })

  it('reports a failure with reportError without onActionError', async () => {
    const report = vi.fn()
    vi.stubGlobal('reportError', report)
    const error = new Error('offline')
    const instance = create({ clickAction: () => Promise.reject(error) })
    instance.api.click(new Event('click'))
    await flush()
    expect(report).toHaveBeenCalledWith(error)
    expect(instance.state.actionError).toBe(error)
    expect(instance.state.pending).toBe(false)
  })
})

describe('a change that holds its rollback', () => {
  let s: Awaited<ReturnType<typeof load>>
  beforeAll(async () => {
    s = await load()
  })

  const create = (hold: (rollBack: () => void) => boolean, options: Record<string, unknown>) => {
    const { kernel } = s
    const order = kernel.definePrimitive({
      name: 'order',
      options: kernel.defineOptions({
        value: kernel.opt.action(kernel.opt.value<number>({ controlled: true, default: 0 })),
        valueChangeAction: kernel.opt.value<(value: number, details: any) => unknown>({
          action: true,
        }),
        onActionError: kernel.opt.value<(error: unknown, details: any) => void>(),
      }),
      api: (context) => ({
        move: (value: number) => context.change('value', value, { reason: 'none', hold }),
      }),
      slots: (slot) => ({ root: slot({}) }),
    })
    return kernel.createInstance(order, { host: s.testHost.host(), options } as never) as any
  }

  it('keeps the value and pending after a rejection until rollBack is called, once', async () => {
    const run = deferred()
    const error = new Error('offline')
    const onActionError = vi.fn()
    const held: (() => void)[] = []
    const instance = create((rollBack) => held.push(rollBack) > 0, {
      valueChangeAction: () => run.promise,
      onActionError,
    })
    instance.api.move(1)
    run.reject(error)
    await flush()
    expect(held).toHaveLength(1)
    expect(instance.state.value).toBe(1)
    expect(instance.state.pending).toBe(true)
    expect(onActionError).not.toHaveBeenCalled()

    held[0]()
    held[0]()
    expect(instance.state.value).toBe(0)
    expect(instance.state.pending).toBe(false)
    expect(instance.state.actionError).toBe(error)
    expect(onActionError).toHaveBeenCalledTimes(1)
  })

  it('rolls back at once when the hold is refused, and does not ask about a success', async () => {
    const runs = [deferred(), deferred()]
    let calls = 0
    const hold = vi.fn(() => false)
    const instance = create(hold, {
      valueChangeAction: () => runs[calls++].promise,
      onActionError: () => {},
    })
    instance.api.move(1)
    runs[0].resolve()
    await flush()
    expect(hold).not.toHaveBeenCalled()
    expect(instance.state.value).toBe(1)

    instance.api.move(2)
    runs[1].reject(new Error('offline'))
    await flush()
    expect(hold).toHaveBeenCalledTimes(1)
    expect(instance.state.value).toBe(1)
    expect(instance.state.pending).toBe(false)
  })

  it('does nothing for a held rollback released after destroy', async () => {
    const run = deferred()
    const onActionError = vi.fn()
    let release = () => {}
    const instance = create(
      (rollBack) => {
        release = rollBack
        return true
      },
      { valueChangeAction: () => run.promise, onActionError },
    )
    instance.api.move(1)
    run.reject(new Error('offline'))
    await flush()
    instance.destroy()
    await flush()
    release()
    expect(onActionError).not.toHaveBeenCalled()
  })
})
