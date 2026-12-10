import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { act } from '@mui/internal-test-utils'
import { createRenderer } from '#test-utils'

/**
 * The contract of a `<key>ChangeAction` (decision 210), run on every framework: shown value and
 * `data-pending` while it runs, rollback and `onActionError`, the order of two changes, the
 * controlled value after it settles and the signal. A component's suite describes how to render
 * it and what it shows; the cases are shared.
 */

export interface Deferred {
  promise: Promise<void>
  resolve(): void
  reject(reason: unknown): void
}

export function deferred(): Deferred {
  let resolve!: () => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<void>((onResolve, onReject) => {
    resolve = onResolve
    reject = onReject
  })
  return { promise, resolve, reject }
}

/** Lets the settled promise's callbacks and the framework's update run. */
export async function settle() {
  for (let i = 0; i < 3; i += 1) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
  }
}

export function stubReportError() {
  const report = vi.fn()
  vi.stubGlobal('reportError', report)
  onTestFinished(() => {
    vi.unstubAllGlobals()
  })
  return report
}

export const failed = (state: { actionError?: unknown }) =>
  state.actionError ? 'failed' : undefined

export interface ActionContract {
  /** The describe title, e.g. `<Checkbox.Root /> prop: checkedChangeAction`. */
  title: string
  actionProp: string
  changeProp: string
  render(props: Record<string, unknown>): any
  /** A controlled instance whose action awaits `save`, then writes the value when `update`. */
  renderControlled(props: { save(value: any): Promise<void>; update: boolean }): any
  /** What the user presses, by index. */
  targets(): HTMLElement[]
  /** The element that carries `data-pending` and the root's attributes. */
  root(): HTMLElement
  /** The shown value as a string. */
  shown(): string
  /** The target index each of three presses uses. */
  presses: [number, number, number]
  /** The value each press asks for, and what is shown right after it. */
  values: [unknown, unknown, unknown]
  shownAfter: [string, string, string]
  initial: string
  /** Props that make a press do nothing. */
  blocked?: Record<string, unknown> | undefined
}

export function describeActionContract(contract: ActionContract) {
  const { actionProp, changeProp, presses, values, shownAfter, initial } = contract
  const props = (extra: Record<string, unknown>) => contract.render(extra)

  describe(contract.title, () => {
    const { render } = createRenderer()

    it('shows the new value at once and data-pending until the promise resolves', async () => {
      const run = deferred()
      const { user } = await render(props({ [actionProp]: () => run.promise }))
      expect(contract.shown()).toBe(initial)
      expect(contract.root()).not.toHaveAttribute('data-pending')

      await user.click(contract.targets()[presses[0]])

      expect(contract.shown()).toBe(shownAfter[0])
      expect(contract.root()).toHaveAttribute('data-pending')
      expect(contract.root()).not.toHaveAttribute('aria-busy')

      run.resolve()
      await settle()

      expect(contract.root()).not.toHaveAttribute('data-pending')
      expect(contract.shown()).toBe(shownAfter[0])
    })

    it('passes the value and the details onChange received, with a signal', async () => {
      const action = vi.fn()
      const onChange = vi.fn()
      const { user } = await render(props({ [actionProp]: action, [changeProp]: onChange }))

      await user.click(contract.targets()[presses[0]])

      expect(action).toHaveBeenCalledTimes(1)
      expect(action.mock.calls[0][0]).toEqual(values[0])
      expect(action.mock.calls[0][1]).toBe(onChange.mock.calls[0][1])
      expect(action.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal)
    })

    it('rolls back on a rejection and calls onActionError', async () => {
      const report = stubReportError()
      const run = deferred()
      const error = new Error('offline')
      const onActionError = vi.fn()
      const { user } = await render(props({ onActionError, [actionProp]: () => run.promise }))

      await user.click(contract.targets()[presses[0]])
      expect(contract.shown()).toBe(shownAfter[0])

      run.reject(error)
      await settle()

      expect(contract.shown()).toBe(initial)
      expect(contract.root()).not.toHaveAttribute('data-pending')
      expect(onActionError).toHaveBeenCalledTimes(1)
      expect(onActionError.mock.calls[0][0]).toBe(error)
      expect(report).not.toHaveBeenCalled()
    })

    it('reports a failure with reportError when there is no onActionError', async () => {
      const report = stubReportError()
      const run = deferred()
      const error = new Error('offline')
      const { user } = await render(props({ [actionProp]: () => run.promise }))

      await user.click(contract.targets()[presses[0]])
      run.reject(error)
      await settle()

      expect(report).toHaveBeenCalledTimes(1)
      expect(report.mock.calls[0][0]).toBe(error)
      expect(contract.shown()).toBe(initial)
    })

    it('treats a throw as a failure', async () => {
      stubReportError()
      const error = new Error('thrown')
      const onActionError = vi.fn()
      const { user } = await render(
        props({
          onActionError,
          [actionProp]: () => {
            throw error
          },
        }),
      )

      await user.click(contract.targets()[presses[0]])
      await settle()

      expect(onActionError.mock.calls[0][0]).toBe(error)
      expect(contract.shown()).toBe(initial)
      expect(contract.root()).not.toHaveAttribute('data-pending')
    })

    it('keeps actionError in the render state until the next change starts', async () => {
      const run = deferred()
      let calls = 0
      const { user } = await render(
        props({
          className: failed,
          onActionError: () => {},
          [actionProp]: () => (calls++ === 0 ? run.promise : undefined),
        }),
      )

      await user.click(contract.targets()[presses[0]])
      expect(contract.root()).not.toHaveClass('failed')

      run.reject(new Error('offline'))
      await settle()
      expect(contract.root()).toHaveClass('failed')

      await user.click(contract.targets()[presses[1]])
      await settle()
      expect(contract.root()).not.toHaveClass('failed')
    })

    it('shows the controlled value the action updated after it settles', async () => {
      const run = deferred()
      const { user } = await render(
        contract.renderControlled({ save: () => run.promise, update: true }),
      )

      await user.click(contract.targets()[presses[0]])
      expect(contract.shown()).toBe(shownAfter[0])
      expect(contract.root()).toHaveAttribute('data-pending')

      run.resolve()
      await settle()

      expect(contract.root()).not.toHaveAttribute('data-pending')
      expect(contract.shown()).toBe(shownAfter[0])
    })

    it('shows the old controlled value after it settles when the action did not update the prop', async () => {
      const run = deferred()
      const { user } = await render(
        contract.renderControlled({ save: () => run.promise, update: false }),
      )

      await user.click(contract.targets()[presses[0]])
      expect(contract.shown()).toBe(shownAfter[0])

      run.resolve()
      await settle()

      expect(contract.root()).not.toHaveAttribute('data-pending')
      expect(contract.shown()).toBe(initial)
    })

    it('runs a change made while one is pending after it, and a third replaces the waiting one', async () => {
      const runs = [deferred(), deferred(), deferred()]
      const calls: unknown[] = []
      const action = (value: unknown) => {
        calls.push(value)
        return runs[calls.length - 1].promise
      }
      const { user } = await render(props({ [actionProp]: action }))

      await user.click(contract.targets()[presses[0]])
      await user.click(contract.targets()[presses[1]])
      expect(contract.shown()).toBe(shownAfter[1])
      await user.click(contract.targets()[presses[2]])
      expect(contract.shown()).toBe(shownAfter[2])
      expect(calls).toEqual([values[0]])

      runs[0].resolve()
      await settle()
      expect(calls).toEqual([values[0], values[2]])
      expect(contract.root()).toHaveAttribute('data-pending')

      runs[1].resolve()
      await settle()
      expect(calls).toEqual([values[0], values[2]])
      expect(contract.root()).not.toHaveAttribute('data-pending')
      expect(contract.shown()).toBe(shownAfter[2])
    })

    it('drops the waiting change when the pending one fails', async () => {
      stubReportError()
      const first = deferred()
      const calls: unknown[] = []
      const { user } = await render(
        props({
          onActionError: () => {},
          [actionProp]: (value: unknown) => {
            calls.push(value)
            return first.promise
          },
        }),
      )

      await user.click(contract.targets()[presses[0]])
      await user.click(contract.targets()[presses[1]])
      expect(contract.root()).toHaveAttribute('data-pending')
      expect(contract.shown()).toBe(shownAfter[1])

      first.reject(new Error('offline'))
      await settle()

      expect(calls).toEqual([values[0]])
      expect(contract.root()).not.toHaveAttribute('data-pending')
      expect(contract.shown()).toBe(initial)
    })

    it('runs nothing and shows no change when onChange cancels', async () => {
      const action = vi.fn(() => deferred().promise)
      const { user } = await render(
        props({
          [actionProp]: action,
          [changeProp]: (_: unknown, details: { cancel(): void }) => details.cancel(),
        }),
      )

      await user.click(contract.targets()[presses[0]])

      expect(action).not.toHaveBeenCalled()
      expect(contract.shown()).toBe(initial)
      expect(contract.root()).not.toHaveAttribute('data-pending')
    })

    it('never sets data-pending for an action that returns no promise', async () => {
      const action = vi.fn(() => 'saved')
      const { user } = await render(props({ [actionProp]: action }))
      const pending: (string | null)[] = []
      const observer = new MutationObserver((records) => {
        for (const record of records) pending.push(record.oldValue)
      })
      observer.observe(contract.root(), {
        attributeFilter: ['data-pending'],
        attributeOldValue: true,
      })
      onTestFinished(() => observer.disconnect())

      await user.click(contract.targets()[presses[0]])
      await settle()

      expect(action).toHaveBeenCalledTimes(1)
      expect(contract.shown()).toBe(shownAfter[0])
      expect([...pending, ...observer.takeRecords().map((record) => record.oldValue)]).toEqual([])
    })

    it('aborts the signal on unmount and reports nothing afterwards', async () => {
      const report = stubReportError()
      const run = deferred()
      const onActionError = vi.fn()
      let signal: AbortSignal | undefined
      const { user, unmount } = await render(
        props({
          onActionError,
          [actionProp]: (_: unknown, details: { signal: AbortSignal }) => {
            signal = details.signal
            return run.promise
          },
        }),
      )

      await user.click(contract.targets()[presses[0]])
      expect(signal!.aborted).toBe(false)

      unmount()
      await settle()
      expect(signal!.aborted).toBe(true)

      run.reject(new Error('late'))
      await settle()
      expect(onActionError).not.toHaveBeenCalled()
      expect(report).not.toHaveBeenCalled()
    })

    if (contract.blocked) {
      it('runs nothing while the press is blocked', async () => {
        const action = vi.fn(() => deferred().promise)
        const { user } = await render(props({ ...contract.blocked, [actionProp]: action }))

        await user.click(contract.targets()[presses[0]])

        expect(action).not.toHaveBeenCalled()
        expect(contract.shown()).toBe(initial)
        expect(contract.root()).not.toHaveAttribute('data-pending')
      })
    }
  })
}
