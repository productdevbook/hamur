import * as React from 'react'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { act, screen, waitFor } from '@mui/internal-test-utils'
import { Combobox } from '@base-ui/react/combobox'
import { shadowContainer } from '../neutral/shadow'
import { createRenderer } from '#test-utils'

/** `valueChangeAction` (decision 210): the Combobox's tests, run on every framework. */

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

const input = () => screen.getByRole('combobox')
const submitted = (container: Element) =>
  new FormData(container.querySelector('form')!).get('letter')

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
  await user.click(input())
  await user.click(await screen.findByRole('option', { name }))
  await waitFor(() => {
    expect(screen.queryByRole('listbox')).toBe(null)
  })
}

function Parts() {
  return (
    <React.Fragment>
      <Combobox.Input />
      <Combobox.Trigger data-testid="trigger" />
      <Combobox.Portal>
        <Combobox.Positioner>
          <Combobox.Popup>
            <Combobox.List>
              {['a', 'b', 'c'].map((value) => (
                <Combobox.Item key={value} value={value}>
                  {value}
                </Combobox.Item>
              ))}
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </React.Fragment>
  )
}

function Controlled(props: { save: (value: string) => Promise<void>; update: boolean }) {
  const [value, setValue] = React.useState('a')
  return (
    <form>
      <Combobox.Root
        name="letter"
        value={value}
        valueChangeAction={async (next: string) => {
          await props.save(next)
          if (props.update) setValue(next)
        }}
      >
        <Parts />
      </Combobox.Root>
    </form>
  )
}

describe('<Combobox.Root /> prop: valueChangeAction', () => {
  const { render } = createRenderer()

  it('shows the new value at once and data-pending on the input and trigger until the promise resolves', async () => {
    const run = deferred()
    const { user, container } = await render(
      <form>
        <Combobox.Root name="letter" defaultValue="a" valueChangeAction={() => run.promise}>
          <Parts />
        </Combobox.Root>
      </form>,
    )
    expect(submitted(container)).toBe('a')
    expect(input()).not.toHaveAttribute('data-pending')

    await choose(user, 'b')

    expect(submitted(container)).toBe('b')
    expect(input()).toHaveAttribute('data-pending')
    expect(screen.getByTestId('trigger')).toHaveAttribute('data-pending')
    expect(input()).not.toHaveAttribute('aria-busy')

    run.resolve()
    await settle()

    expect(input()).not.toHaveAttribute('data-pending')
    expect(screen.getByTestId('trigger')).not.toHaveAttribute('data-pending')
    expect(submitted(container)).toBe('b')
  })

  it('rolls back an uncontrolled combobox on a rejection and calls onActionError', async () => {
    const report = stubReportError()
    const run = deferred()
    const error = new Error('offline')
    const onActionError = vi.fn()
    const { user, container } = await render(
      <form>
        <Combobox.Root
          name="letter"
          defaultValue="a"
          onActionError={onActionError}
          valueChangeAction={() => run.promise}
        >
          <Parts />
        </Combobox.Root>
      </form>,
    )

    await choose(user, 'b')
    expect(submitted(container)).toBe('b')
    expect(input()).toHaveValue('b')

    run.reject(error)
    await settle()

    expect(submitted(container)).toBe('a')
    expect(input()).toHaveValue('a')
    expect(input()).not.toHaveAttribute('data-pending')
    expect(onActionError).toHaveBeenCalledTimes(1)
    expect(onActionError.mock.calls[0][0]).toBe(error)
    expect(report).not.toHaveBeenCalled()
  })

  it('puts back the text the input had before the commit when the failed value rolls back and the input text is free-form', async () => {
    stubReportError()
    const run = deferred()
    const { user } = await render(
      <Combobox.Root
        defaultValue="a"
        defaultInputValue="typed"
        valueChangeAction={() => run.promise}
      >
        <Parts />
      </Combobox.Root>,
    )
    expect(input()).toHaveValue('typed')

    await choose(user, 'b')
    expect(input()).toHaveValue('b')

    run.reject(new Error('offline'))
    await settle()

    expect(input()).toHaveValue('typed')
  })

  it('reports a failure with reportError when there is no onActionError', async () => {
    const report = stubReportError()
    const run = deferred()
    const error = new Error('offline')
    const { user, container } = await render(
      <form>
        <Combobox.Root name="letter" defaultValue="a" valueChangeAction={() => run.promise}>
          <Parts />
        </Combobox.Root>
      </form>,
    )

    await choose(user, 'b')
    run.reject(error)
    await settle()

    expect(report).toHaveBeenCalledTimes(1)
    expect(report.mock.calls[0][0]).toBe(error)
    expect(submitted(container)).toBe('a')
  })

  it('shows the controlled prop the action updated after it settles', async () => {
    const run = deferred()
    const { user, container } = await render(<Controlled save={() => run.promise} update />)

    await choose(user, 'b')
    expect(submitted(container)).toBe('b')
    expect(input()).toHaveAttribute('data-pending')

    run.resolve()
    await settle()

    expect(input()).not.toHaveAttribute('data-pending')
    expect(submitted(container)).toBe('b')
  })

  it('shows the old controlled value after it settles when the action did not update the prop', async () => {
    const run = deferred()
    const { user, container } = await render(<Controlled save={() => run.promise} update={false} />)

    await choose(user, 'b')
    expect(submitted(container)).toBe('b')

    run.resolve()
    await settle()

    expect(input()).not.toHaveAttribute('data-pending')
    expect(submitted(container)).toBe('a')
  })

  it('runs a change made while one is pending after it, and a third replaces the waiting one', async () => {
    const runs = [deferred(), deferred(), deferred()]
    const calls: string[] = []
    const action = (value: string) => {
      calls.push(value)
      return runs[calls.length - 1].promise
    }
    const { user, container } = await render(
      <form>
        <Combobox.Root name="letter" defaultValue="a" valueChangeAction={action}>
          <Parts />
        </Combobox.Root>
      </form>,
    )

    await choose(user, 'b')
    await choose(user, 'c')
    expect(submitted(container)).toBe('c')
    await choose(user, 'a')
    expect(submitted(container)).toBe('a')
    expect(calls).toEqual(['b'])

    runs[0].resolve()
    await settle()
    expect(calls).toEqual(['b', 'a'])
    expect(input()).toHaveAttribute('data-pending')

    runs[1].resolve()
    await settle()
    expect(calls).toEqual(['b', 'a'])
    expect(input()).not.toHaveAttribute('data-pending')
    expect(submitted(container)).toBe('a')
  })

  it('runs nothing and shows no change when onValueChange cancels', async () => {
    const action = vi.fn(() => deferred().promise)
    const { user, container } = await render(
      <form>
        <Combobox.Root
          name="letter"
          defaultValue="a"
          valueChangeAction={action}
          onValueChange={(_: unknown, details: { cancel(): void }) => details.cancel()}
        >
          <Parts />
        </Combobox.Root>
      </form>,
    )

    await user.click(input())
    await user.click(await screen.findByRole('option', { name: 'b' }))

    expect(action).not.toHaveBeenCalled()
    expect(submitted(container)).toBe('a')
    expect(input()).not.toHaveAttribute('data-pending')
  })

  it('aborts the signal on unmount and reports nothing afterwards', async () => {
    const report = stubReportError()
    const run = deferred()
    const onActionError = vi.fn()
    let signal: AbortSignal | undefined
    const { user, unmount } = await render(
      <Combobox.Root
        defaultValue="a"
        onActionError={onActionError}
        valueChangeAction={(_: string, details: { signal: AbortSignal }) => {
          signal = details.signal
          return run.promise
        }}
      >
        <Parts />
      </Combobox.Root>,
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
    const { user, container } = await render(
      <form>
        <Combobox.Root name="letter" defaultValue="a" valueChangeAction={action}>
          <Parts />
        </Combobox.Root>
      </form>,
    )
    const pending: (string | null)[] = []
    const observer = new MutationObserver((records) => {
      for (const record of records) pending.push(record.oldValue)
    })
    observer.observe(input(), { attributeFilter: ['data-pending'], attributeOldValue: true })
    onTestFinished(() => observer.disconnect())

    await choose(user, 'b')
    await settle()

    expect(action).toHaveBeenCalledTimes(1)
    expect(submitted(container)).toBe('b')
    expect([...pending, ...observer.takeRecords().map((record) => record.oldValue)]).toEqual([])
  })
})

describe('<Combobox.Label />', () => {
  const { render } = createRenderer()

  it('finds the trigger in an intermediate shadow root', async () => {
    const { shadow, container: host } = shadowContainer()
    const container = document.createElement('div')
    host.attachShadow({ mode: 'open' }).append(container)
    await render(
      <Combobox.Root>
        <Combobox.Label data-testid="caption">Letter</Combobox.Label>
        <Combobox.Trigger data-testid="control">Open</Combobox.Trigger>
      </Combobox.Root>,
      { container },
    )
    const control = container.querySelector<HTMLElement>('[data-testid="control"]')!
    shadow.append(control)
    await act(async () => container.querySelector<HTMLElement>('[data-testid="caption"]')!.click())
    expect(shadow.activeElement).toBe(control)
    container.append(control)
  })
})
