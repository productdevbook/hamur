import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'

/**
 * The contract of a `<key>ChangeAction` (decision 210) on a primitive, with no framework: the
 * requested value and `data-pending` while it runs, the commit, the rollback, the order of runs
 * and the signal. A component's file says how to make its primitive and how a change reaches it.
 */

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

type Loaded = Awaited<ReturnType<typeof loadKernel>>

export interface PrimitiveActionContract {
  title: string
  /** The option and the state key of the changed value, e.g. `checked`. */
  key: string
  actionOption: string
  changeOption: string
  /** The primitive and what makes a change, from a freshly loaded kernel. */
  load(k: Loaded): Promise<{
    primitive: any
    /** The kernel the primitive was defined with, when it is not the loaded one. */
    kernel?: any
    /** Makes a change of the key through the primitive's api, with the details of that change. */
    change(instance: any, value: unknown): void
    /** The slot whose attributes carry `data-pending`. */
    root: string
  }>
  /** The three values the changes ask for, the first different from the default. */
  values: [unknown, unknown, unknown]
  /** The default value of the key, and the option that sets it to a controlled one. */
  initial: unknown
}

export function describePrimitiveAction(contract: PrimitiveActionContract) {
  const { key, actionOption, changeOption, values, initial } = contract
  describe(`${contract.title}: ${actionOption}`, () => {
    let loaded: Loaded
    let subject: Awaited<ReturnType<PrimitiveActionContract['load']>>
    beforeAll(async () => {
      loaded = await loadKernel()
      subject = await contract.load(loaded)
    })
    afterEach(() => {
      vi.unstubAllGlobals()
    })

    const create = (options: Record<string, unknown> = {}) =>
      (subject.kernel ?? loaded.kernel).createInstance(subject.primitive, {
        host: loaded.testHost.host(),
        options,
      })
    const state = (instance: any) => instance.state[key]

    it('shows the requested value with data-pending until the promise resolves, then commits it', async () => {
      const run = deferred()
      const instance = create({ [actionOption]: () => run.promise })
      const root = loaded.testHost.render(instance, subject.root as never)
      expect(root.result.attrs['data-pending']).toBe(undefined)
      subject.change(instance, values[0])
      expect(state(instance)).toEqual(values[0])
      expect(root.result.attrs['data-pending']).toBe('')
      expect(root.result.state).toMatchObject({ pending: true })
      run.resolve()
      await flush()
      expect(root.result.attrs['data-pending']).toBe(undefined)
      expect(state(instance)).toEqual(values[0])
      expect(instance.state.pending).toBe(false)
    })

    it('passes the details the change callback received, with a signal', () => {
      const onChange = vi.fn()
      const action = vi.fn()
      subject.change(create({ [changeOption]: onChange, [actionOption]: action }), values[0])
      const details = action.mock.calls[0][1]
      expect(action.mock.calls[0][0]).toEqual(values[0])
      expect(details).toBe(onChange.mock.calls[0][1])
      expect(details.signal).toBeInstanceOf(AbortSignal)
      expect(details.signal.aborted).toBe(false)
    })

    it('commits a sync action at once and never sets pending', () => {
      const instance = create({ [actionOption]: () => 'done' })
      const seen: unknown[] = []
      instance.watch((tracker: any) => {
        seen.push(instance.view(tracker).state.pending)
      })
      subject.change(instance, values[0])
      expect(state(instance)).toEqual(values[0])
      expect(seen).toEqual([false])
    })

    it('rolls back on a rejection, keeps actionError and calls onActionError', async () => {
      const run = deferred()
      const error = new Error('offline')
      const onActionError = vi.fn()
      const report = vi.fn()
      vi.stubGlobal('reportError', report)
      const instance = create({ [actionOption]: () => run.promise, onActionError })
      subject.change(instance, values[0])
      expect(state(instance)).toEqual(values[0])
      run.reject(error)
      await flush()
      expect(state(instance)).toEqual(initial)
      expect(instance.state.pending).toBe(false)
      expect(instance.state.actionError).toBe(error)
      expect(onActionError).toHaveBeenCalledWith(error, expect.objectContaining({ reason: 'none' }))
      expect(report).not.toHaveBeenCalled()
    })

    it('reports a failure with reportError without onActionError, and a throw is one too', () => {
      const error = new Error('thrown')
      const report = vi.fn()
      vi.stubGlobal('reportError', report)
      const instance = create({
        [actionOption]: () => {
          throw error
        },
      })
      subject.change(instance, values[0])
      expect(state(instance)).toEqual(initial)
      expect(instance.state.actionError).toBe(error)
      expect(report).toHaveBeenCalledWith(error)
    })

    it('queues a change made while one runs, and a third replaces the waiting one', async () => {
      const runs = [deferred(), deferred(), deferred()]
      const calls: unknown[] = []
      const instance = create({
        [actionOption]: (value: unknown) => {
          calls.push(value)
          return runs[calls.length - 1].promise
        },
      })
      subject.change(instance, values[0])
      subject.change(instance, values[1])
      subject.change(instance, values[2])
      expect(calls).toEqual([values[0]])
      expect(state(instance)).toEqual(values[2])
      expect(instance.state.pending).toBe(true)
      runs[0].resolve()
      await flush()
      expect(calls).toEqual([values[0], values[2]])
      expect(instance.state.pending).toBe(true)
      runs[1].resolve()
      await flush()
      expect(instance.state.pending).toBe(false)
      expect(state(instance)).toEqual(values[2])
    })

    it('drops the waiting run when the running one fails', async () => {
      vi.stubGlobal('reportError', vi.fn())
      const first = deferred()
      const calls: unknown[] = []
      const instance = create({
        [actionOption]: (value: unknown) => {
          calls.push(value)
          return first.promise
        },
      })
      subject.change(instance, values[0])
      subject.change(instance, values[1])
      expect(instance.state.pending).toBe(true)
      first.reject(new Error('no'))
      await flush()
      expect(calls).toEqual([values[0]])
      expect(instance.state.pending).toBe(false)
      expect(state(instance)).toEqual(initial)
    })

    it('runs nothing when the change callback cancels', () => {
      const action = vi.fn()
      const instance = create({
        [actionOption]: action,
        [changeOption]: (_: unknown, details: { cancel(): void }) => details.cancel(),
      })
      subject.change(instance, values[0])
      expect(action).not.toHaveBeenCalled()
      expect(state(instance)).toEqual(initial)
      expect(instance.state.pending).toBe(false)
    })

    it('aborts the signal on destroy and settles nothing afterwards', async () => {
      const run = deferred()
      const onActionError = vi.fn()
      let signal: AbortSignal | undefined
      const instance = create({
        onActionError,
        [actionOption]: (_: unknown, details: { signal: AbortSignal }) => {
          signal = details.signal
          return run.promise
        },
      })
      subject.change(instance, values[0])
      instance.destroy()
      await flush()
      expect(signal!.aborted).toBe(true)
      run.reject(new Error('late'))
      await flush()
      expect(onActionError).not.toHaveBeenCalled()
      expect(instance.state.pending).toBe(false)
      expect(state(instance)).toEqual(initial)
    })

    it('writes the value at once without an action', () => {
      const instance = create()
      subject.change(instance, values[0])
      expect(state(instance)).toEqual(values[0])
      expect(instance.state.pending).toBe(false)
    })
  })
}
