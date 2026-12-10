import * as React from 'react'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { act, screen } from '@mui/internal-test-utils'
import { Field } from '@base-ui/react/field'
import { Form } from '@base-ui/react/form'
import { createRenderer } from '#test-utils'

/** `submitAction` (decision 210): the Form's tests, run on every framework. */

interface Deferred<T = void> {
  promise: Promise<T>
  resolve(value: T): void
  reject(reason: unknown): void
}

function deferred<T = void>(): Deferred<T> {
  let resolve!: (value: T) => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<T>((onResolve, onReject) => {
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

const form = () => screen.getByTestId('form')
const send = () => screen.getByRole('button', { name: 'Send' })
const errorText = () => screen.queryByTestId('error')?.textContent ?? ''
const failed = (state: { actionError: unknown }) => (state.actionError ? 'failed' : undefined)

function stubReportError() {
  const report = vi.fn()
  vi.stubGlobal('reportError', report)
  onTestFinished(() => {
    vi.unstubAllGlobals()
  })
  return report
}

function Fields() {
  return (
    <React.Fragment>
      <Field.Root name="email">
        <Field.Control defaultValue="a@b.c" />
        <Field.Error data-testid="error" />
      </Field.Root>
      <button type="submit">Send</button>
    </React.Fragment>
  )
}

describe('<Form /> prop: submitAction', () => {
  const { render } = createRenderer()

  it('runs with the values and a signal after onFormSubmit, with data-pending and aria-disabled until the promise resolves', async () => {
    const run = deferred()
    const order: string[] = []
    const action = vi.fn((_: unknown, details: { signal: AbortSignal }) => {
      order.push('action')
      expect(details.signal).toBeInstanceOf(AbortSignal)
      return run.promise
    })
    const { user } = await render(
      <Form data-testid="form" submitAction={action} onFormSubmit={() => order.push('submit')}>
        <Fields />
      </Form>,
    )
    expect(form()).not.toHaveAttribute('data-pending')

    await user.click(send())

    expect(action).toHaveBeenCalledTimes(1)
    expect(action.mock.calls[0][0]).toEqual({ email: 'a@b.c' })
    expect(order).toEqual(['submit', 'action'])
    expect(form()).toHaveAttribute('data-pending')
    expect(form()).toHaveAttribute('aria-disabled', 'true')
    expect(form()).not.toHaveAttribute('aria-busy')

    run.resolve()
    await settle()

    expect(form()).not.toHaveAttribute('data-pending')
    expect(form()).not.toHaveAttribute('aria-disabled')
  })

  it('ignores a submit made while one is pending, and calls neither onSubmit nor onFormSubmit for it', async () => {
    const run = deferred()
    const action = vi.fn(() => run.promise)
    const onSubmit = vi.fn()
    const onFormSubmit = vi.fn()
    const { user } = await render(
      <Form
        data-testid="form"
        submitAction={action}
        onSubmit={onSubmit}
        onFormSubmit={onFormSubmit}
      >
        <Fields />
      </Form>,
    )

    await user.click(send())
    await user.click(send())

    expect(action).toHaveBeenCalledTimes(1)
    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(onFormSubmit).toHaveBeenCalledTimes(1)

    run.resolve()
    await settle()
    await user.click(send())

    expect(action).toHaveBeenCalledTimes(2)
  })

  it('stops the native submit of Enter in a field while one is pending', async () => {
    const run = deferred()
    const action = vi.fn(() => run.promise)
    const { user } = await render(
      <Form data-testid="form" submitAction={action}>
        <Fields />
      </Form>,
    )

    await user.click(screen.getByRole('textbox'))
    await user.keyboard('{Enter}')
    await user.keyboard('{Enter}')

    expect(action).toHaveBeenCalledTimes(1)
  })

  it('applies the errors the action returns, as the errors prop is', async () => {
    const run = deferred<{ errors: Record<string, string> }>()
    const { user } = await render(
      <Form data-testid="form" submitAction={() => run.promise}>
        <Fields />
      </Form>,
    )

    await user.click(send())
    expect(errorText()).toBe('')

    run.resolve({ errors: { email: 'Taken' } })
    await settle()

    expect(errorText()).toBe('Taken')
    expect(form()).not.toHaveAttribute('data-pending')
  })

  it('calls onActionError with the reason on a rejection and keeps actionError until the next submit', async () => {
    const report = stubReportError()
    const run = deferred()
    const error = new Error('offline')
    const onActionError = vi.fn()
    let calls = 0
    const { user } = await render(
      <Form
        data-testid="form"
        className={failed}
        onActionError={onActionError}
        submitAction={() => (calls++ === 0 ? run.promise : undefined)}
      >
        <Fields />
      </Form>,
    )

    await user.click(send())
    expect(form()).not.toHaveClass('failed')

    run.reject(error)
    await settle()

    expect(form()).not.toHaveAttribute('data-pending')
    expect(form()).toHaveClass('failed')
    expect(onActionError).toHaveBeenCalledTimes(1)
    expect(onActionError.mock.calls[0][0]).toBe(error)
    expect(report).not.toHaveBeenCalled()

    await user.click(send())
    await settle()
    expect(form()).not.toHaveClass('failed')
  })

  it('reports a failure with reportError when there is no onActionError', async () => {
    const report = stubReportError()
    const run = deferred()
    const error = new Error('offline')
    const { user } = await render(
      <Form data-testid="form" submitAction={() => run.promise}>
        <Fields />
      </Form>,
    )

    await user.click(send())
    run.reject(error)
    await settle()

    expect(report).toHaveBeenCalledTimes(1)
    expect(report.mock.calls[0][0]).toBe(error)
  })

  it('runs nothing while a field is invalid', async () => {
    const action = vi.fn(() => deferred().promise)
    const { user } = await render(
      <Form data-testid="form" submitAction={action}>
        <Field.Root name="email">
          <Field.Control required />
        </Field.Root>
        <button type="submit">Send</button>
      </Form>,
    )

    await user.click(send())

    expect(action).not.toHaveBeenCalled()
    expect(form()).not.toHaveAttribute('data-pending')
  })

  it('aborts the signal on unmount and reports nothing afterwards', async () => {
    const report = stubReportError()
    const run = deferred()
    const onActionError = vi.fn()
    let signal: AbortSignal | undefined
    const { user, unmount } = await render(
      <Form
        data-testid="form"
        onActionError={onActionError}
        submitAction={(_: unknown, details: { signal: AbortSignal }) => {
          signal = details.signal
          return run.promise
        }}
      >
        <Fields />
      </Form>,
    )

    await user.click(send())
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
      <Form data-testid="form" submitAction={action}>
        <Fields />
      </Form>,
    )
    const pending: (string | null)[] = []
    const observer = new MutationObserver((records) => {
      for (const record of records) pending.push(record.oldValue)
    })
    observer.observe(form(), { attributeFilter: ['data-pending'], attributeOldValue: true })
    onTestFinished(() => observer.disconnect())

    await user.click(send())
    await settle()

    expect(action).toHaveBeenCalledTimes(1)
    expect([...pending, ...observer.takeRecords().map((record) => record.oldValue)]).toEqual([])
  })
})
