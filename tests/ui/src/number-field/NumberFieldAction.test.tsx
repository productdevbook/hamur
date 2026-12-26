import * as React from 'react'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { act, fireEvent, screen } from '@mui/internal-test-utils'
import { NumberField } from '@base-ui/react/number-field'
import { createRenderer } from '#test-utils'

/** `valueCommittedAction` (decision 210): the Number Field's tests, run on every framework. */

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

const field = () => screen.getByRole('textbox')
const root = () => screen.getByTestId('root')

function stubReportError() {
  const report = vi.fn()
  vi.stubGlobal('reportError', report)
  onTestFinished(() => {
    vi.unstubAllGlobals()
  })
  return report
}

type User = { keyboard(keys: string): Promise<void> }

async function focusAndStep(user: User, keys = '{ArrowUp}') {
  await act(async () => {
    field().focus()
  })
  await user.keyboard(keys)
}

function Parts() {
  return (
    <NumberField.Group>
      <NumberField.Decrement />
      <NumberField.Input data-testid="input" />
      <NumberField.Increment />
    </NumberField.Group>
  )
}

describe('<NumberField.Root /> prop: valueCommittedAction', () => {
  const { render } = createRenderer()

  it('leaves IME candidate navigation alone even without key code 229', async () => {
    const onValueChange = vi.fn()
    await render(
      <NumberField.Root defaultValue={42} onValueChange={onValueChange}>
        <Parts />
      </NumberField.Root>,
    )
    await act(async () => field().focus())
    await fireEvent.keyDown(field(), { key: 'ArrowDown', isComposing: true })
    expect(onValueChange).not.toHaveBeenCalled()
    expect(field()).toHaveValue('42')
  })

  it('rejects compact suffixes on paste without changing the amount', async () => {
    const onValueChange = vi.fn()
    const { user } = await render(
      <NumberField.Root
        locale="en-US"
        format={{ notation: 'compact' }}
        step="any"
        onValueChange={onValueChange}
      >
        <Parts />
      </NumberField.Root>,
    )
    await user.click(field())
    await user.paste('1.2K')
    expect(onValueChange).not.toHaveBeenCalled()
    expect(field()).toHaveValue('')
    await user.paste('1.2')
    expect(field()).toHaveValue('1.2')
  })

  it('keeps an incomplete draft visible and blocks submission of the previous number', async () => {
    const { user } = await render(
      <form data-testid="form">
        <NumberField.Root name="amount" required defaultValue={42}>
          <Parts />
        </NumberField.Root>
      </form>,
    )
    const form = screen.getByTestId<HTMLFormElement>('form')
    await user.click(field())
    await user.keyboard('{Control>}a{/Control}-')
    expect(field()).toHaveValue('-')
    expect(field()).not.toHaveAttribute('aria-invalid', 'true')
    await user.tab()
    expect(field()).toHaveValue('-')
    expect(form.checkValidity()).toBe(false)
    await user.click(field())
    await user.keyboard('{End}3')
    expect(field()).toHaveValue('-3')
    expect(form.checkValidity()).toBe(true)
  })

  it('has data-pending on its parts until the promise resolves and keeps the committed value', async () => {
    const run = deferred()
    const { user } = await render(
      <NumberField.Root
        data-testid="root"
        defaultValue={5}
        valueCommittedAction={() => run.promise}
      >
        <Parts />
      </NumberField.Root>,
    )
    expect(root()).not.toHaveAttribute('data-pending')

    await focusAndStep(user)

    expect(field()).toHaveValue('6')
    expect(root()).toHaveAttribute('data-pending')
    expect(screen.getByTestId('input')).toHaveAttribute('data-pending')
    expect(root()).not.toHaveAttribute('aria-busy')

    run.resolve()
    await settle()

    expect(root()).not.toHaveAttribute('data-pending')
    expect(screen.getByTestId('input')).not.toHaveAttribute('data-pending')
    expect(field()).toHaveValue('6')
  })

  it('passes the committed value and details with a signal to the action, after onValueCommitted', async () => {
    const order: string[] = []
    const action = vi.fn((_: number | null, details: { signal: AbortSignal; reason: string }) => {
      order.push('action')
      return details.reason
    })
    const { user } = await render(
      <NumberField.Root
        defaultValue={5}
        valueCommittedAction={action}
        onValueCommitted={() => order.push('committed')}
      >
        <Parts />
      </NumberField.Root>,
    )

    await focusAndStep(user)

    expect(action).toHaveBeenCalledTimes(1)
    expect(action.mock.calls[0][0]).toBe(6)
    expect(action.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal)
    expect(action.mock.calls[0][1].reason).toBe('keyboard')
    expect(order).toEqual(['committed', 'action'])
  })

  it('rolls an uncontrolled field back to the last confirmed value on a rejection and calls onActionError', async () => {
    const report = stubReportError()
    const run = deferred()
    const error = new Error('offline')
    const onActionError = vi.fn()
    const { user } = await render(
      <NumberField.Root
        data-testid="root"
        defaultValue={5}
        onActionError={onActionError}
        valueCommittedAction={() => run.promise}
      >
        <Parts />
      </NumberField.Root>,
    )

    await focusAndStep(user)
    expect(field()).toHaveValue('6')

    run.reject(error)
    await settle()

    expect(field()).toHaveValue('5')
    expect(root()).not.toHaveAttribute('data-pending')
    expect(onActionError).toHaveBeenCalledTimes(1)
    expect(onActionError.mock.calls[0][0]).toBe(error)
    expect(report).not.toHaveBeenCalled()
  })

  it('reports a failure with reportError when there is no onActionError', async () => {
    const report = stubReportError()
    const run = deferred()
    const error = new Error('offline')
    const { user } = await render(
      <NumberField.Root defaultValue={5} valueCommittedAction={() => run.promise}>
        <Parts />
      </NumberField.Root>,
    )

    await focusAndStep(user)
    run.reject(error)
    await settle()

    expect(report).toHaveBeenCalledTimes(1)
    expect(report.mock.calls[0][0]).toBe(error)
    expect(field()).toHaveValue('5')
  })

  it('runs a commit made while one is pending after it, and a third replaces the waiting one', async () => {
    const runs = [deferred(), deferred(), deferred()]
    const calls: (number | null)[] = []
    const action = (value: number | null) => {
      calls.push(value)
      return runs[calls.length - 1].promise
    }
    const { user } = await render(
      <NumberField.Root data-testid="root" defaultValue={5} valueCommittedAction={action}>
        <Parts />
      </NumberField.Root>,
    )

    await focusAndStep(user, '{ArrowUp}{ArrowUp}{ArrowUp}')
    expect(field()).toHaveValue('8')
    expect(calls).toEqual([6])

    runs[0].resolve()
    await settle()
    expect(calls).toEqual([6, 8])
    expect(root()).toHaveAttribute('data-pending')

    runs[1].resolve()
    await settle()
    expect(calls).toEqual([6, 8])
    expect(root()).not.toHaveAttribute('data-pending')
    expect(field()).toHaveValue('8')
  })

  it('drops the waiting commit when the pending one fails', async () => {
    stubReportError()
    const first = deferred()
    const calls: (number | null)[] = []
    const { user } = await render(
      <NumberField.Root
        data-testid="root"
        defaultValue={5}
        onActionError={() => {}}
        valueCommittedAction={(value: number | null) => {
          calls.push(value)
          return first.promise
        }}
      >
        <Parts />
      </NumberField.Root>,
    )

    await focusAndStep(user, '{ArrowUp}{ArrowUp}')
    expect(field()).toHaveValue('7')

    first.reject(new Error('offline'))
    await settle()

    expect(calls).toEqual([6])
    expect(root()).not.toHaveAttribute('data-pending')
    expect(field()).toHaveValue('5')
  })

  it('runs nothing when onValueChange cancels', async () => {
    const action = vi.fn(() => deferred().promise)
    const { user } = await render(
      <NumberField.Root
        defaultValue={5}
        valueCommittedAction={action}
        onValueChange={(_: unknown, details: { cancel(): void }) => details.cancel()}
      >
        <Parts />
      </NumberField.Root>,
    )

    await focusAndStep(user)

    expect(action).not.toHaveBeenCalled()
    expect(field()).toHaveValue('5')
  })

  it('runs nothing when read-only', async () => {
    const action = vi.fn(() => deferred().promise)
    const { user } = await render(
      <NumberField.Root defaultValue={5} readOnly valueCommittedAction={action}>
        <Parts />
      </NumberField.Root>,
    )

    await focusAndStep(user)

    expect(action).not.toHaveBeenCalled()
    expect(field()).toHaveValue('5')
  })

  it('aborts the signal on unmount and reports nothing afterwards', async () => {
    const report = stubReportError()
    const run = deferred()
    const onActionError = vi.fn()
    let signal: AbortSignal | undefined
    const { user, unmount } = await render(
      <NumberField.Root
        defaultValue={5}
        onActionError={onActionError}
        valueCommittedAction={(_: number | null, details: { signal: AbortSignal }) => {
          signal = details.signal
          return run.promise
        }}
      >
        <Parts />
      </NumberField.Root>,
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
      <NumberField.Root data-testid="root" defaultValue={5} valueCommittedAction={action}>
        <Parts />
      </NumberField.Root>,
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
    expect(field()).toHaveValue('6')
    expect([...pending, ...observer.takeRecords().map((record) => record.oldValue)]).toEqual([])
  })
})
