import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { screen } from '@mui/internal-test-utils'
import { Editable } from '@base-ui/react/editable'
import { createRenderer } from '#test-utils'
import { deferred, describeActionContract, settle } from '../action-contract'

const root = () => screen.getByTestId('root')
const preview = () => screen.getByTestId('preview')
const input = () => screen.getByTestId('input') as HTMLInputElement
const submitted = () =>
  Array.from(new FormData(screen.getByTestId('form') as HTMLFormElement).entries())

const TEXTS = ['Ada', 'Grace', 'Mary']

/** Opens the Input, whose text is selected, and types over it. */
async function type(user: any, text: string) {
  await user.click(preview())
  await user.keyboard(text)
}

function Parts() {
  return (
    <React.Fragment>
      <Editable.Preview data-testid="preview" aria-label="Name" />
      <Editable.Input data-testid="input" aria-label="Name" />
    </React.Fragment>
  )
}

function Controlled(props: { save: (value: string) => Promise<void>; update: boolean }) {
  const [value, setValue] = React.useState('Jane')
  return (
    <Editable.Root
      data-testid="root"
      value={value}
      valueChangeAction={async (next: string) => {
        await props.save(next)
        if (props.update) setValue(next)
      }}
    >
      <Parts />
    </Editable.Root>
  )
}

describeActionContract({
  title: '<Editable.Root /> prop: valueChangeAction',
  actionProp: 'valueChangeAction',
  changeProp: 'onValueChange',
  render: (props) => (
    <Editable.Root data-testid="root" defaultValue="Jane" {...props}>
      <Parts />
    </Editable.Root>
  ),
  renderControlled: (props) => <Controlled {...props} />,
  press: (user, index) => type(user, `${TEXTS[index]}{Enter}`),
  root,
  shown: () => screen.queryByTestId('preview')?.textContent ?? 'Jane',
  presses: [0, 1, 2],
  values: TEXTS as [string, string, string],
  shownAfter: TEXTS as [string, string, string],
  initial: 'Jane',
  blocked: { disabled: true },
})

describe('<Editable.Root /> prop: valueChangeAction, the edit', () => {
  const { render } = createRenderer()

  it('does not run while typing or on a cancel, and runs once at the commit', async () => {
    const action = vi.fn()
    const onInputValueChange = vi.fn()
    const { user } = await render(
      <Editable.Root
        data-testid="root"
        defaultValue="Jane"
        valueChangeAction={action}
        onInputValueChange={onInputValueChange}
      >
        <Parts />
      </Editable.Root>,
    )

    await type(user, 'Ada')
    expect(input().value).toBe('Ada')
    expect(onInputValueChange).toHaveBeenCalled()
    expect(action).not.toHaveBeenCalled()

    await user.keyboard('{Escape}')
    expect(preview().textContent).toBe('Jane')
    expect(action).not.toHaveBeenCalled()

    await type(user, 'Ada{Enter}')
    expect(action.mock.calls.map((call) => call[0])).toEqual(['Ada'])
  })

  it('shows the last confirmed text in the Preview and in a reopened Input after a rollback', async () => {
    const runs = [deferred(), deferred()]
    let calls = 0
    const { user } = await render(
      <Editable.Root
        data-testid="root"
        defaultValue="Jane"
        valueChangeAction={() => runs[calls++].promise}
        onActionError={() => {}}
      >
        <Parts />
      </Editable.Root>,
    )
    await type(user, 'Ada{Enter}')
    runs[0].resolve()
    await settle()

    await type(user, 'Grace{Enter}')
    expect(preview().textContent).toBe('Grace')
    runs[1].reject(new Error('offline'))
    await settle()
    expect(preview().textContent).toBe('Ada')

    await user.click(preview())
    expect(input().value).toBe('Ada')
  })

  it('keeps the draft of an edit that is open when the run fails', async () => {
    const run = deferred()
    const { user } = await render(
      <Editable.Root
        data-testid="root"
        defaultValue="Jane"
        valueChangeAction={() => run.promise}
        onActionError={() => {}}
      >
        <Parts />
      </Editable.Root>,
    )
    await type(user, 'Ada{Enter}')
    await type(user, 'Grace')

    run.reject(new Error('offline'))
    await settle()
    expect(input().value).toBe('Grace')
    expect(input()).toHaveFocus()

    await user.keyboard('{Escape}')
    expect(preview().textContent).toBe('Jane')
  })

  it('marks every part with data-pending and submits the shown text', async () => {
    const run = deferred()
    const { user } = await render(
      <form data-testid="form" onSubmit={(event: any) => event.preventDefault()}>
        <Editable.Root
          data-testid="root"
          name="name"
          defaultValue="Jane"
          valueChangeAction={() => run.promise}
          onActionError={() => {}}
        >
          <Parts />
          <Editable.EditTrigger data-testid="edit" />
          <Editable.SubmitTrigger data-testid="submit" />
          <Editable.CancelTrigger data-testid="cancel" />
        </Editable.Root>
      </form>,
    )
    await type(user, 'Ada{Enter}')
    expect(root()).toHaveAttribute('data-pending')
    expect(preview()).toHaveAttribute('data-pending')
    expect(screen.getByTestId('edit')).toHaveAttribute('data-pending')
    expect(submitted()).toEqual([['name', 'Ada']])

    await user.click(preview())
    expect(input()).toHaveAttribute('data-pending')
    expect(screen.getByTestId('submit')).toHaveAttribute('data-pending')
    expect(screen.getByTestId('cancel')).toHaveAttribute('data-pending')

    run.reject(new Error('offline'))
    await settle()
    expect(input()).not.toHaveAttribute('data-pending')
    expect(submitted()).toEqual([['name', 'Jane']])
  })
})
