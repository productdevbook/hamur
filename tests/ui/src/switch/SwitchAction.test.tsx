import * as React from 'react'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { act, screen } from '@mui/internal-test-utils'
import { Switch } from '@base-ui/react/switch'
import { createRenderer } from '#test-utils'

/**
 * `checkedChangeAction` (decision 210, `docs/design/log/async-actions.md` section 10): the tests of
 * the Switch prototype, run on every framework.
 */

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

/** Lets the settled promise's callbacks and the framework's update run. */
async function settle() {
  for (let i = 0; i < 3; i += 1) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
  }
}

const root = () => screen.getByRole('switch')
const thumb = () => screen.getByTestId('thumb')
const failed = (state: { actionError: unknown }) => (state.actionError ? 'failed' : undefined)

function stubReportError() {
  const report = vi.fn()
  vi.stubGlobal('reportError', report)
  onTestFinished(() => {
    vi.unstubAllGlobals()
  })
  return report
}

/** The values `aria-checked` took, in order, the current one last. */
function recordChecked(element: Element) {
  const values: (string | null)[] = []
  const observer = new MutationObserver((records) => {
    for (const record of records) values.push(record.oldValue)
  })
  observer.observe(element, { attributeFilter: ['aria-checked'], attributeOldValue: true })
  onTestFinished(() => observer.disconnect())
  return () => {
    for (const record of observer.takeRecords()) values.push(record.oldValue)
    return [...values, element.getAttribute('aria-checked')]
  }
}

function Controlled(props: {
  save: (value: boolean) => Promise<void>
  update: boolean
  onActionError?: (error: unknown) => void
}) {
  const [checked, setChecked] = React.useState(false)
  return (
    <Switch.Root
      checked={checked}
      onActionError={props.onActionError}
      checkedChangeAction={async (next: boolean) => {
        await props.save(next)
        if (props.update) setChecked(next)
      }}
    >
      <Switch.Thumb data-testid="thumb" />
    </Switch.Root>
  )
}

describe('<Switch.Root /> prop: checkedChangeAction', () => {
  const { render } = createRenderer()

  it('shows the new value at once and data-pending on the root and thumb until the promise resolves', async () => {
    const run = deferred()
    const { user } = await render(
      <Switch.Root checkedChangeAction={() => run.promise}>
        <Switch.Thumb data-testid="thumb" />
      </Switch.Root>,
    )
    expect(root()).toHaveAttribute('aria-checked', 'false')
    expect(root()).not.toHaveAttribute('data-pending')

    await user.click(root())

    expect(root()).toHaveAttribute('aria-checked', 'true')
    expect(root()).toHaveAttribute('data-checked')
    expect(root()).toHaveAttribute('data-pending')
    expect(thumb()).toHaveAttribute('data-pending')
    expect(root()).not.toHaveAttribute('aria-busy')

    run.resolve()
    await settle()

    expect(root()).not.toHaveAttribute('data-pending')
    expect(thumb()).not.toHaveAttribute('data-pending')
    expect(root()).toHaveAttribute('aria-checked', 'true')
  })

  it('rolls back an uncontrolled switch on a rejection and calls onActionError', async () => {
    const report = stubReportError()
    const run = deferred()
    const error = new Error('offline')
    const onActionError = vi.fn()
    const { user } = await render(
      <Switch.Root onActionError={onActionError} checkedChangeAction={() => run.promise} />,
    )

    await user.click(root())
    expect(root()).toHaveAttribute('aria-checked', 'true')

    run.reject(error)
    await settle()

    expect(root()).toHaveAttribute('aria-checked', 'false')
    expect(root()).not.toHaveAttribute('data-pending')
    expect(onActionError).toHaveBeenCalledTimes(1)
    expect(onActionError.mock.calls[0][0]).toBe(error)
    expect(report).not.toHaveBeenCalled()
  })

  it('keeps actionError in the render state until the next change starts', async () => {
    const run = deferred()
    let calls = 0
    const { user } = await render(
      <Switch.Root
        className={failed}
        onActionError={() => {}}
        checkedChangeAction={() => (calls++ === 0 ? run.promise : undefined)}
      />,
    )

    await user.click(root())
    expect(root()).not.toHaveClass('failed')

    run.reject(new Error('offline'))
    await settle()
    expect(root()).toHaveClass('failed')

    await user.click(root())
    await settle()
    expect(root()).toHaveAttribute('aria-checked', 'true')
    expect(root()).not.toHaveClass('failed')
  })

  it('reports a failure with reportError when there is no onActionError', async () => {
    const report = stubReportError()
    const run = deferred()
    const error = new Error('offline')
    const { user } = await render(<Switch.Root checkedChangeAction={() => run.promise} />)

    await user.click(root())
    run.reject(error)
    await settle()

    expect(report).toHaveBeenCalledTimes(1)
    expect(report.mock.calls[0][0]).toBe(error)
    expect(root()).toHaveAttribute('aria-checked', 'false')
  })

  it('shows the controlled prop the action updated after it settles', async () => {
    const run = deferred()
    const { user } = await render(<Controlled save={() => run.promise} update />)

    await user.click(root())
    expect(root()).toHaveAttribute('aria-checked', 'true')
    expect(root()).toHaveAttribute('data-pending')

    run.resolve()
    await settle()

    expect(root()).not.toHaveAttribute('data-pending')
    expect(root()).toHaveAttribute('aria-checked', 'true')
  })

  it('shows the old controlled value after it settles when the action did not update the prop', async () => {
    const run = deferred()
    const { user } = await render(<Controlled save={() => run.promise} update={false} />)

    await user.click(root())
    expect(root()).toHaveAttribute('aria-checked', 'true')

    run.resolve()
    await settle()

    expect(root()).not.toHaveAttribute('data-pending')
    expect(root()).toHaveAttribute('aria-checked', 'false')
  })

  it('never shows the old value between the app update and the end of pending', async () => {
    const run = deferred()
    const { user } = await render(<Controlled save={() => run.promise} update />)
    const values = recordChecked(root())

    await user.click(root())
    run.resolve()
    await settle()

    expect(root()).not.toHaveAttribute('data-pending')
    expect(values()).toEqual(['false', 'true'])
  })

  it('runs a change made while one is pending after it, and a third replaces the waiting one', async () => {
    const runs = [deferred(), deferred(), deferred()]
    const calls: boolean[] = []
    const action = (value: boolean) => {
      calls.push(value)
      return runs[calls.length - 1].promise
    }
    const { user } = await render(<Switch.Root checkedChangeAction={action} />)

    await user.click(root())
    await user.click(root())
    expect(root()).toHaveAttribute('aria-checked', 'false')
    await user.click(root())
    expect(root()).toHaveAttribute('aria-checked', 'true')
    expect(calls).toEqual([true])

    runs[0].resolve()
    await settle()
    expect(calls).toEqual([true, true])
    expect(root()).toHaveAttribute('data-pending')

    runs[1].resolve()
    await settle()
    expect(calls).toEqual([true, true])
    expect(root()).not.toHaveAttribute('data-pending')
    expect(root()).toHaveAttribute('aria-checked', 'true')
  })

  it('drops the waiting change when the pending one fails', async () => {
    stubReportError()
    const first = deferred()
    const calls: boolean[] = []
    const { user } = await render(
      <Switch.Root
        onActionError={() => {}}
        checkedChangeAction={(value: boolean) => {
          calls.push(value)
          return first.promise
        }}
      />,
    )

    await user.click(root())
    await user.click(root())
    expect(root()).toHaveAttribute('data-pending')
    expect(root()).toHaveAttribute('aria-checked', 'false')

    first.reject(new Error('offline'))
    await settle()

    expect(calls).toEqual([true])
    expect(root()).not.toHaveAttribute('data-pending')
    expect(root()).toHaveAttribute('aria-checked', 'false')
  })

  it('runs nothing and shows no change when onCheckedChange cancels', async () => {
    const action = vi.fn(() => deferred().promise)
    const { user } = await render(
      <Switch.Root
        checkedChangeAction={action}
        onCheckedChange={(_: boolean, details: { cancel(): void }) => details.cancel()}
      />,
    )

    await user.click(root())

    expect(action).not.toHaveBeenCalled()
    expect(root()).toHaveAttribute('aria-checked', 'false')
    expect(root()).not.toHaveAttribute('data-pending')
  })

  it.each([
    { name: 'disabled', props: { disabled: true } },
    { name: 'readOnly', props: { readOnly: true } },
  ])('runs nothing when $name', async ({ props }) => {
    const action = vi.fn(() => deferred().promise)
    const { user } = await render(<Switch.Root {...props} checkedChangeAction={action} />)

    await user.click(root())

    expect(action).not.toHaveBeenCalled()
    expect(root()).toHaveAttribute('aria-checked', 'false')
    expect(root()).not.toHaveAttribute('data-pending')
  })

  it('keeps focus on the root while pending and after it settles', async () => {
    const run = deferred()
    const { user } = await render(
      <div>
        <button type="button">Before</button>
        <Switch.Root checkedChangeAction={() => run.promise} />
      </div>,
    )
    await user.click(screen.getByRole('button', { name: 'Before' }))
    expect(screen.getByRole('button', { name: 'Before' })).toHaveFocus()

    await user.click(root())
    expect(root()).toHaveAttribute('data-pending')
    expect(root()).toHaveFocus()

    run.resolve()
    await settle()
    expect(root()).not.toHaveAttribute('data-pending')
    expect(root()).toHaveFocus()
  })

  it('aborts the signal on unmount and reports nothing afterwards', async () => {
    const report = stubReportError()
    const run = deferred()
    const onActionError = vi.fn()
    let signal: AbortSignal | undefined
    const { user, unmount } = await render(
      <Switch.Root
        onActionError={onActionError}
        checkedChangeAction={(_: boolean, details: { signal: AbortSignal }) => {
          signal = details.signal
          return run.promise
        }}
      />,
    )

    await user.click(root())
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
    const { user } = await render(<Switch.Root checkedChangeAction={action} />)
    const pending: (string | null)[] = []
    const observer = new MutationObserver((records) => {
      for (const record of records) pending.push(record.oldValue)
    })
    observer.observe(root(), { attributeFilter: ['data-pending'], attributeOldValue: true })
    onTestFinished(() => observer.disconnect())

    await user.click(root())
    await settle()

    expect(action).toHaveBeenCalledTimes(1)
    expect(root()).toHaveAttribute('aria-checked', 'true')
    expect([...pending, ...observer.takeRecords().map((record) => record.oldValue)]).toEqual([])
  })

  it('submits the requested value with the form while pending', async () => {
    const run = deferred()
    const { user, container } = await render(
      <form>
        <Switch.Root name="notify" checkedChangeAction={() => run.promise} />
      </form>,
    )
    const form = container.querySelector('form')!
    expect(new FormData(form).get('notify')).toBe(null)

    await user.click(root())

    expect(root()).toHaveAttribute('data-pending')
    expect(new FormData(form).get('notify')).toBe('on')

    run.resolve()
    await settle()
  })
})
