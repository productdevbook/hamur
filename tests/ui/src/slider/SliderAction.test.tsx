import * as React from 'react'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { act, screen } from '@mui/internal-test-utils'
import { Slider } from '@base-ui/react/slider'
import { createRenderer } from '#test-utils'

/** `valueCommittedAction` (decision 210): the Slider's tests, run on every framework. */

interface Deferred {
  promise: Promise<void>
  resolve(): void
  reject(reason: unknown): void
}

function deferred(): Deferred {
  let resolve!: () => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<void>((onResolve, onReject) => {
    resolve = onResolve
    reject = onReject
  })
  return { promise, resolve, reject }
}

async function settle() {
  for (let i = 0; i < 3; i += 1) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
  }
}

const slider = () => screen.getByRole('slider')
const root = () => screen.getByTestId('root')
const thumb = () => screen.getByTestId('thumb')

function stubReportError() {
  const report = vi.fn()
  vi.stubGlobal('reportError', report)
  onTestFinished(() => {
    vi.unstubAllGlobals()
  })
  return report
}

type User = { keyboard(keys: string): Promise<void> }

async function focusAndStep(user: User, keys = '{ArrowRight}') {
  await act(async () => {
    slider().focus()
  })
  await user.keyboard(keys)
}

function Parts() {
  return (
    <Slider.Control>
      <Slider.Track>
        <Slider.Indicator />
        <Slider.Thumb data-testid="thumb" />
      </Slider.Track>
    </Slider.Control>
  )
}

describe('<Slider.Root /> prop: valueCommittedAction', () => {
  const { render } = createRenderer()

  it('has data-pending on its parts until the promise resolves and keeps the committed value', async () => {
    const run = deferred()
    const { user } = await render(
      <Slider.Root data-testid="root" defaultValue={20} valueCommittedAction={() => run.promise}>
        <Parts />
      </Slider.Root>,
    )
    expect(root()).not.toHaveAttribute('data-pending')

    await focusAndStep(user)

    expect(slider()).toHaveAttribute('aria-valuenow', '21')
    expect(root()).toHaveAttribute('data-pending')
    expect(thumb()).toHaveAttribute('data-pending')
    expect(root()).not.toHaveAttribute('aria-busy')

    run.resolve()
    await settle()

    expect(root()).not.toHaveAttribute('data-pending')
    expect(thumb()).not.toHaveAttribute('data-pending')
    expect(slider()).toHaveAttribute('aria-valuenow', '21')
  })

  it('passes the committed value and details with a signal to the action, after onValueCommitted', async () => {
    const order: string[] = []
    const action = vi.fn((_: number, details: { signal: AbortSignal; reason: string }) => {
      order.push('action')
      return details.reason
    })
    const { user } = await render(
      <Slider.Root
        defaultValue={20}
        valueCommittedAction={action}
        onValueCommitted={() => order.push('committed')}
      >
        <Parts />
      </Slider.Root>,
    )

    await focusAndStep(user)

    expect(action).toHaveBeenCalledTimes(1)
    expect(action.mock.calls[0][0]).toBe(21)
    expect(action.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal)
    expect(action.mock.calls[0][1].reason).toBe('keyboard')
    expect(order).toEqual(['committed', 'action'])
  })

  it('rolls an uncontrolled slider back to the last confirmed value on a rejection and calls onActionError', async () => {
    const report = stubReportError()
    const run = deferred()
    const error = new Error('offline')
    const onActionError = vi.fn()
    const { user } = await render(
      <Slider.Root
        data-testid="root"
        defaultValue={20}
        onActionError={onActionError}
        valueCommittedAction={() => run.promise}
      >
        <Parts />
      </Slider.Root>,
    )

    await focusAndStep(user)
    expect(slider()).toHaveAttribute('aria-valuenow', '21')

    run.reject(error)
    await settle()

    expect(slider()).toHaveAttribute('aria-valuenow', '20')
    expect(root()).not.toHaveAttribute('data-pending')
    expect(onActionError).toHaveBeenCalledTimes(1)
    expect(onActionError.mock.calls[0][0]).toBe(error)
    expect(report).not.toHaveBeenCalled()
  })

  it('rolls back to the value of the last success, not to the first one', async () => {
    stubReportError()
    const runs = [deferred(), deferred()]
    let calls = 0
    const { user } = await render(
      <Slider.Root
        defaultValue={20}
        onActionError={() => {}}
        valueCommittedAction={() => runs[calls++].promise}
      >
        <Parts />
      </Slider.Root>,
    )

    await focusAndStep(user)
    runs[0].resolve()
    await settle()
    await user.keyboard('{ArrowRight}')
    expect(slider()).toHaveAttribute('aria-valuenow', '22')

    runs[1].reject(new Error('offline'))
    await settle()

    expect(slider()).toHaveAttribute('aria-valuenow', '21')
  })

  it('reports a failure with reportError when there is no onActionError', async () => {
    const report = stubReportError()
    const run = deferred()
    const error = new Error('offline')
    const { user } = await render(
      <Slider.Root defaultValue={20} valueCommittedAction={() => run.promise}>
        <Parts />
      </Slider.Root>,
    )

    await focusAndStep(user)
    run.reject(error)
    await settle()

    expect(report).toHaveBeenCalledTimes(1)
    expect(report.mock.calls[0][0]).toBe(error)
    expect(slider()).toHaveAttribute('aria-valuenow', '20')
  })

  it('runs a commit made while one is pending after it, and a third replaces the waiting one', async () => {
    const runs = [deferred(), deferred(), deferred()]
    const calls: number[] = []
    const action = (value: number) => {
      calls.push(value)
      return runs[calls.length - 1].promise
    }
    const { user } = await render(
      <Slider.Root data-testid="root" defaultValue={20} valueCommittedAction={action}>
        <Parts />
      </Slider.Root>,
    )

    await focusAndStep(user, '{ArrowRight}{ArrowRight}{ArrowRight}')
    expect(slider()).toHaveAttribute('aria-valuenow', '23')
    expect(calls).toEqual([21])

    runs[0].resolve()
    await settle()
    expect(calls).toEqual([21, 23])
    expect(root()).toHaveAttribute('data-pending')

    runs[1].resolve()
    await settle()
    expect(calls).toEqual([21, 23])
    expect(root()).not.toHaveAttribute('data-pending')
    expect(slider()).toHaveAttribute('aria-valuenow', '23')
  })

  it('drops the waiting commit when the pending one fails', async () => {
    stubReportError()
    const first = deferred()
    const calls: number[] = []
    const { user } = await render(
      <Slider.Root
        data-testid="root"
        defaultValue={20}
        onActionError={() => {}}
        valueCommittedAction={(value: number) => {
          calls.push(value)
          return first.promise
        }}
      >
        <Parts />
      </Slider.Root>,
    )

    await focusAndStep(user, '{ArrowRight}{ArrowRight}')
    expect(slider()).toHaveAttribute('aria-valuenow', '22')

    first.reject(new Error('offline'))
    await settle()

    expect(calls).toEqual([21])
    expect(root()).not.toHaveAttribute('data-pending')
    expect(slider()).toHaveAttribute('aria-valuenow', '20')
  })

  it('runs nothing when onValueChange cancels', async () => {
    const action = vi.fn(() => deferred().promise)
    const { user } = await render(
      <Slider.Root
        defaultValue={20}
        valueCommittedAction={action}
        onValueChange={(_: unknown, details: { cancel(): void }) => details.cancel()}
      >
        <Parts />
      </Slider.Root>,
    )

    await focusAndStep(user)

    expect(action).not.toHaveBeenCalled()
    expect(slider()).toHaveAttribute('aria-valuenow', '20')
  })

  it('aborts the signal on unmount and reports nothing afterwards', async () => {
    const report = stubReportError()
    const run = deferred()
    const onActionError = vi.fn()
    let signal: AbortSignal | undefined
    const { user, unmount } = await render(
      <Slider.Root
        defaultValue={20}
        onActionError={onActionError}
        valueCommittedAction={(_: number, details: { signal: AbortSignal }) => {
          signal = details.signal
          return run.promise
        }}
      >
        <Parts />
      </Slider.Root>,
    )

    await focusAndStep(user)
    expect(signal!.aborted).toBe(false)

    unmount()
    await settle()
    expect(signal!.aborted).toBe(true)

    run.reject(new Error('late'))
    await settle()
    expect(onActionError).not.toHaveBeenCalled()
    expect(report).not.toHaveBeenCalled()
  })

  it('never sets data-pending for an action that returns no promise', async () => {
    const action = vi.fn(() => 'saved')
    const { user } = await render(
      <Slider.Root data-testid="root" defaultValue={20} valueCommittedAction={action}>
        <Parts />
      </Slider.Root>,
    )
    const pending: (string | null)[] = []
    const observer = new MutationObserver((records) => {
      for (const record of records) pending.push(record.oldValue)
    })
    observer.observe(root(), { attributeFilter: ['data-pending'], attributeOldValue: true })
    onTestFinished(() => observer.disconnect())

    await focusAndStep(user)
    await settle()

    expect(action).toHaveBeenCalledTimes(1)
    expect(slider()).toHaveAttribute('aria-valuenow', '21')
    expect([...pending, ...observer.takeRecords().map((record) => record.oldValue)]).toEqual([])
  })
})
