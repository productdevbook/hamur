import * as React from 'react'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { act, fireEvent, screen, waitFor } from '@mui/internal-test-utils'
import { Select } from '@base-ui/react/select'
import { shadowContainer } from '../neutral/shadow'
import { createRenderer } from '#test-utils'

/** `valueChangeAction` (decision 210): the Select's tests, run on every framework. */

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

const trigger = () => screen.getByRole('combobox')
const valueText = () => screen.getByTestId('value')

function stubReportError() {
  const report = vi.fn()
  vi.stubGlobal('reportError', report)
  onTestFinished(() => {
    vi.unstubAllGlobals()
  })
  return report
}

type User = { click(element: Element): Promise<void> }

async function choose(user: User, name: string) {
  await user.click(trigger())
  await user.click(await screen.findByRole('option', { name }))
  await waitFor(() => {
    expect(screen.queryByRole('listbox')).toBe(null)
  })
}

function Popup() {
  return (
    <Select.Portal>
      <Select.Positioner alignItemWithTrigger={false}>
        <Select.Popup>
          {['a', 'b', 'c'].map((value) => (
            <Select.Item key={value} value={value}>
              <Select.ItemText>{value}</Select.ItemText>
            </Select.Item>
          ))}
        </Select.Popup>
      </Select.Positioner>
    </Select.Portal>
  )
}

function Parts() {
  return (
    <React.Fragment>
      <Select.Trigger>
        <Select.Value data-testid="value" />
        <Select.Icon data-testid="icon" />
      </Select.Trigger>
      <Popup />
    </React.Fragment>
  )
}

function Controlled(props: { save: (value: string) => Promise<void>; update: boolean }) {
  const [value, setValue] = React.useState('a')
  return (
    <Select.Root
      value={value}
      valueChangeAction={async (next: string) => {
        await props.save(next)
        if (props.update) setValue(next)
      }}
    >
      <Parts />
    </Select.Root>
  )
}

describe('<Select.Root /> prop: valueChangeAction', () => {
  const { render } = createRenderer()

  it('shows the new value at once and data-pending on the trigger, value and icon until the promise resolves', async () => {
    const run = deferred()
    const { user } = await render(
      <Select.Root defaultValue="a" valueChangeAction={() => run.promise}>
        <Parts />
      </Select.Root>,
    )
    expect(valueText()).toHaveTextContent('a')
    expect(trigger()).not.toHaveAttribute('data-pending')

    await choose(user, 'b')

    expect(valueText()).toHaveTextContent('b')
    expect(trigger()).toHaveAttribute('data-pending')
    expect(valueText()).toHaveAttribute('data-pending')
    expect(screen.getByTestId('icon')).toHaveAttribute('data-pending')
    expect(trigger()).not.toHaveAttribute('aria-busy')

    run.resolve()
    await settle()

    expect(trigger()).not.toHaveAttribute('data-pending')
    expect(valueText()).not.toHaveAttribute('data-pending')
    expect(valueText()).toHaveTextContent('b')
  })

  it('rolls back an uncontrolled select on a rejection and calls onActionError', async () => {
    const report = stubReportError()
    const run = deferred()
    const error = new Error('offline')
    const onActionError = vi.fn()
    const { user } = await render(
      <Select.Root
        defaultValue="a"
        onActionError={onActionError}
        valueChangeAction={() => run.promise}
      >
        <Parts />
      </Select.Root>,
    )

    await choose(user, 'b')
    expect(valueText()).toHaveTextContent('b')

    run.reject(error)
    await settle()

    expect(valueText()).toHaveTextContent('a')
    expect(trigger()).not.toHaveAttribute('data-pending')
    expect(onActionError).toHaveBeenCalledTimes(1)
    expect(onActionError.mock.calls[0][0]).toBe(error)
    expect(report).not.toHaveBeenCalled()
  })

  it('reports a failure with reportError when there is no onActionError', async () => {
    const report = stubReportError()
    const run = deferred()
    const error = new Error('offline')
    const { user } = await render(
      <Select.Root defaultValue="a" valueChangeAction={() => run.promise}>
        <Parts />
      </Select.Root>,
    )

    await choose(user, 'b')
    run.reject(error)
    await settle()

    expect(report).toHaveBeenCalledTimes(1)
    expect(report.mock.calls[0][0]).toBe(error)
    expect(valueText()).toHaveTextContent('a')
  })

  it('shows the controlled prop the action updated after it settles', async () => {
    const run = deferred()
    const { user } = await render(<Controlled save={() => run.promise} update />)

    await choose(user, 'b')
    expect(valueText()).toHaveTextContent('b')
    expect(trigger()).toHaveAttribute('data-pending')

    run.resolve()
    await settle()

    expect(trigger()).not.toHaveAttribute('data-pending')
    expect(valueText()).toHaveTextContent('b')
  })

  it('shows the old controlled value after it settles when the action did not update the prop', async () => {
    const run = deferred()
    const { user } = await render(<Controlled save={() => run.promise} update={false} />)

    await choose(user, 'b')
    expect(valueText()).toHaveTextContent('b')

    run.resolve()
    await settle()

    expect(trigger()).not.toHaveAttribute('data-pending')
    expect(valueText()).toHaveTextContent('a')
  })

  it('runs a change made while one is pending after it, and a third replaces the waiting one', async () => {
    const runs = [deferred(), deferred(), deferred()]
    const calls: string[] = []
    const action = (value: string) => {
      calls.push(value)
      return runs[calls.length - 1].promise
    }
    const { user } = await render(
      <Select.Root defaultValue="a" valueChangeAction={action}>
        <Parts />
      </Select.Root>,
    )

    await choose(user, 'b')
    await choose(user, 'c')
    expect(valueText()).toHaveTextContent('c')
    await choose(user, 'a')
    expect(valueText()).toHaveTextContent('a')
    expect(calls).toEqual(['b'])

    runs[0].resolve()
    await settle()
    expect(calls).toEqual(['b', 'a'])
    expect(trigger()).toHaveAttribute('data-pending')

    runs[1].resolve()
    await settle()
    expect(calls).toEqual(['b', 'a'])
    expect(trigger()).not.toHaveAttribute('data-pending')
    expect(valueText()).toHaveTextContent('a')
  })

  it('runs nothing and shows no change when onValueChange cancels', async () => {
    const action = vi.fn(() => deferred().promise)
    const { user } = await render(
      <Select.Root
        defaultValue="a"
        valueChangeAction={action}
        onValueChange={(_: unknown, details: { cancel(): void }) => details.cancel()}
      >
        <Parts />
      </Select.Root>,
    )

    await choose(user, 'b')

    expect(action).not.toHaveBeenCalled()
    expect(valueText()).toHaveTextContent('a')
    expect(trigger()).not.toHaveAttribute('data-pending')
  })

  it('aborts the signal on unmount and reports nothing afterwards', async () => {
    const report = stubReportError()
    const run = deferred()
    const onActionError = vi.fn()
    let signal: AbortSignal | undefined
    const { user, unmount } = await render(
      <Select.Root
        defaultValue="a"
        onActionError={onActionError}
        valueChangeAction={(_: string, details: { signal: AbortSignal }) => {
          signal = details.signal
          return run.promise
        }}
      >
        <Parts />
      </Select.Root>,
    )

    await choose(user, 'b')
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
      <Select.Root defaultValue="a" valueChangeAction={action}>
        <Parts />
      </Select.Root>,
    )
    const pending: (string | null)[] = []
    const observer = new MutationObserver((records) => {
      for (const record of records) pending.push(record.oldValue)
    })
    observer.observe(trigger(), { attributeFilter: ['data-pending'], attributeOldValue: true })
    onTestFinished(() => observer.disconnect())

    await choose(user, 'b')
    await settle()

    expect(action).toHaveBeenCalledTimes(1)
    expect(valueText()).toHaveTextContent('b')
    expect([...pending, ...observer.takeRecords().map((record) => record.oldValue)]).toEqual([])
  })

  it('submits the requested value with the form while pending', async () => {
    const run = deferred()
    const { user, container } = await render(
      <form>
        <Select.Root name="letter" defaultValue="a" valueChangeAction={() => run.promise}>
          <Parts />
        </Select.Root>
      </form>,
    )
    const form = container.querySelector('form')!
    expect(new FormData(form).get('letter')).toBe('a')

    await choose(user, 'b')

    expect(trigger()).toHaveAttribute('data-pending')
    expect(new FormData(form).get('letter')).toBe('b')

    run.resolve()
    await settle()
  })
})

describe('<Select.Label />', () => {
  const { render } = createRenderer()

  it('finds the trigger in an intermediate shadow root', async () => {
    const { shadow, container: host } = shadowContainer()
    const container = document.createElement('div')
    host.attachShadow({ mode: 'open' }).append(container)
    await render(
      <Select.Root>
        <Select.Label data-testid="caption">Letter</Select.Label>
        <Select.Trigger data-testid="control">Open</Select.Trigger>
      </Select.Root>,
      { container },
    )
    const control = container.querySelector<HTMLElement>('[data-testid="control"]')!
    shadow.append(control)
    await act(async () => container.querySelector<HTMLElement>('[data-testid="caption"]')!.click())
    expect(shadow.activeElement).toBe(control)
    container.append(control)
  })
})

describe('Select trigger composition', () => {
  const { render } = createRenderer()

  it('ignores a composing arrow on the select trigger', async () => {
    await render(
      <Select.Root>
        <Select.Trigger>Open</Select.Trigger>
      </Select.Root>,
    )
    const trigger = screen.getByText('Open')
    await act(async () => trigger.focus())
    expect(await fireEvent.keyDown(trigger, { key: 'ArrowDown', isComposing: true })).toBe(true)
    expect(trigger).not.toHaveAttribute('aria-expanded', 'true')
  })
})
