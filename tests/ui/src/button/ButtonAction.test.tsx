import * as React from 'react'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { act, screen } from '@mui/internal-test-utils'
import { Button } from '@base-ui/react/button'
import { createRenderer } from '#test-utils'

/** `clickAction` (decision 210): the Button's tests, run on every framework. */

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

const button = () => screen.getByRole('button', { name: 'Save' })
const failed = (state: { actionError: unknown }) => (state.actionError ? 'failed' : undefined)

function stubReportError() {
  const report = vi.fn()
  vi.stubGlobal('reportError', report)
  onTestFinished(() => {
    vi.unstubAllGlobals()
  })
  return report
}

describe('<Button /> prop: clickAction', () => {
  const { render } = createRenderer()

  it('has data-pending and aria-disabled until the promise resolves and stays focusable and enabled', async () => {
    const run = deferred()
    const { user } = await render(<Button clickAction={() => run.promise}>Save</Button>)
    expect(button()).not.toHaveAttribute('data-pending')

    await user.click(button())

    expect(button()).toHaveAttribute('data-pending')
    expect(button()).toHaveAttribute('aria-disabled', 'true')
    expect(button()).not.toHaveAttribute('aria-busy')
    expect(button()).not.toBeDisabled()
    expect(button()).toHaveFocus()

    run.resolve()
    await settle()

    expect(button()).not.toHaveAttribute('data-pending')
    expect(button()).not.toHaveAttribute('aria-disabled')
    expect(button()).toHaveFocus()
  })

  it('runs the action after onClick with the click event and a signal', async () => {
    const order: string[] = []
    const action = vi.fn((_: Event, details: { signal: AbortSignal }) => {
      order.push('action')
      return details.signal
    })
    const { user } = await render(
      <Button clickAction={action} onClick={() => order.push('click')}>
        Save
      </Button>,
    )

    await user.click(button())

    expect(action).toHaveBeenCalledTimes(1)
    expect(action.mock.calls[0][0].type).toBe('click')
    expect(action.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal)
    expect(order).toEqual(['click', 'action'])
  })

  it('ignores a click made while one is pending, and does not call onClick for it', async () => {
    const run = deferred()
    const action = vi.fn(() => run.promise)
    const onClick = vi.fn()
    const { user } = await render(
      <Button clickAction={action} onClick={onClick}>
        Save
      </Button>,
    )

    await user.click(button())
    await user.click(button())
    await user.click(button())

    expect(action).toHaveBeenCalledTimes(1)
    expect(onClick).toHaveBeenCalledTimes(1)

    run.resolve()
    await settle()
    await user.click(button())

    expect(action).toHaveBeenCalledTimes(2)
    expect(onClick).toHaveBeenCalledTimes(2)
  })

  it('does not submit its form for a click made while one is pending', async () => {
    const run = deferred()
    const onSubmit = vi.fn((event: { preventDefault(): void }) => event.preventDefault())
    const { user } = await render(
      <form onSubmit={onSubmit}>
        <Button type="submit" clickAction={() => run.promise}>
          Save
        </Button>
      </form>,
    )

    await user.click(button())
    expect(onSubmit).toHaveBeenCalledTimes(1)

    await user.click(button())
    expect(onSubmit).toHaveBeenCalledTimes(1)

    run.resolve()
    await settle()
    await user.click(button())
    expect(onSubmit).toHaveBeenCalledTimes(2)
  })

  it('calls onActionError with the reason on a rejection and keeps actionError until the next click', async () => {
    const report = stubReportError()
    const run = deferred()
    const error = new Error('offline')
    const onActionError = vi.fn()
    let calls = 0
    const { user } = await render(
      <Button
        className={failed}
        onActionError={onActionError}
        clickAction={() => (calls++ === 0 ? run.promise : undefined)}
      >
        Save
      </Button>,
    )

    await user.click(button())
    expect(button()).not.toHaveClass('failed')

    run.reject(error)
    await settle()

    expect(button()).not.toHaveAttribute('data-pending')
    expect(button()).toHaveClass('failed')
    expect(onActionError).toHaveBeenCalledTimes(1)
    expect(onActionError.mock.calls[0][0]).toBe(error)
    expect(report).not.toHaveBeenCalled()

    await user.click(button())
    await settle()
    expect(button()).not.toHaveClass('failed')
  })

  it('reports a failure with reportError when there is no onActionError', async () => {
    const report = stubReportError()
    const run = deferred()
    const error = new Error('offline')
    const { user } = await render(<Button clickAction={() => run.promise}>Save</Button>)

    await user.click(button())
    run.reject(error)
    await settle()

    expect(report).toHaveBeenCalledTimes(1)
    expect(report.mock.calls[0][0]).toBe(error)
    expect(button()).not.toHaveAttribute('data-pending')
  })

  it('runs nothing when onClick prevents the default', async () => {
    const action = vi.fn(() => deferred().promise)
    const { user } = await render(
      <Button
        clickAction={action}
        onClick={(event: { preventDefault(): void }) => event.preventDefault()}
      >
        Save
      </Button>,
    )

    await user.click(button())

    expect(action).not.toHaveBeenCalled()
    expect(button()).not.toHaveAttribute('data-pending')
  })

  it('runs nothing when disabled', async () => {
    const action = vi.fn(() => deferred().promise)
    const { user } = await render(
      <Button disabled focusableWhenDisabled clickAction={action}>
        Save
      </Button>,
    )

    await user.click(button())

    expect(action).not.toHaveBeenCalled()
    expect(button()).not.toHaveAttribute('data-pending')
  })

  it('aborts the signal on unmount and reports nothing afterwards', async () => {
    const report = stubReportError()
    const run = deferred()
    const onActionError = vi.fn()
    let signal: AbortSignal | undefined
    const { user, unmount } = await render(
      <Button
        onActionError={onActionError}
        clickAction={(_: Event, details: { signal: AbortSignal }) => {
          signal = details.signal
          return run.promise
        }}
      >
        Save
      </Button>,
    )

    await user.click(button())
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
    const { user } = await render(<Button clickAction={action}>Save</Button>)
    const pending: (string | null)[] = []
    const observer = new MutationObserver((records) => {
      for (const record of records) pending.push(record.oldValue)
    })
    observer.observe(button(), { attributeFilter: ['data-pending'], attributeOldValue: true })
    onTestFinished(() => observer.disconnect())

    await user.click(button())
    await settle()

    expect(action).toHaveBeenCalledTimes(1)
    expect([...pending, ...observer.takeRecords().map((record) => record.oldValue)]).toEqual([])
  })
})
