import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@mui/internal-test-utils'
import { Rating } from '@base-ui/react/rating'
import { createRenderer } from '#test-utils'
import { deferred, describeActionContract, settle } from '../action-contract'

const root = () => screen.getByRole('radiogroup')
const stars = () => screen.getAllByRole('radio')
const star = (value: number) => screen.getByTestId(`star-${value}`)
const checked = () =>
  stars()
    .filter((element) => element.getAttribute('aria-checked') === 'true')
    .map((element) => element.getAttribute('data-testid'))
    .join(',')
const submitted = () =>
  Array.from(new FormData(screen.getByTestId('form') as HTMLFormElement).entries())

function Stars() {
  return (
    <React.Fragment>
      <Rating.Item value={1} data-testid="star-1" />
      <Rating.Item value={2} data-testid="star-2" />
      <Rating.Item value={3} data-testid="star-3" />
      <Rating.Value data-testid="value" />
      <Rating.Clear data-testid="clear" />
    </React.Fragment>
  )
}

function Controlled(props: { save: (value: number | null) => Promise<void>; update: boolean }) {
  const [value, setValue] = React.useState<number | null>(null)
  return (
    <Rating.Root
      aria-label="Rating"
      max={3}
      value={value}
      valueChangeAction={async (next: number | null) => {
        await props.save(next)
        if (props.update) setValue(next)
      }}
    >
      <Stars />
    </Rating.Root>
  )
}

describeActionContract({
  title: '<Rating.Root /> prop: valueChangeAction',
  actionProp: 'valueChangeAction',
  changeProp: 'onValueChange',
  render: (props) => (
    <Rating.Root aria-label="Rating" max={3} {...props}>
      <Stars />
    </Rating.Root>
  ),
  renderControlled: (props) => <Controlled {...props} />,
  targets: stars,
  root,
  shown: checked,
  presses: [0, 1, 2],
  values: [1, 2, 3],
  shownAfter: ['star-1', 'star-2', 'star-3'],
  initial: '',
  blocked: { disabled: true },
})

/** A mouse moving onto a star, as the browser sends it. */
async function hover(element: HTMLElement) {
  const init = { pointerType: 'mouse', pointerId: 1, isPrimary: true }
  await fireEvent.pointerOver(element, init)
  await fireEvent.pointerEnter(root(), init)
  await fireEvent.pointerEnter(element, init)
  await fireEvent.pointerMove(element, init)
}

describe('<Rating.Root /> prop: valueChangeAction, preview, clear and form', () => {
  const { render } = createRenderer()

  it('does not run for a hover preview, and runs once for the press', async () => {
    const action = vi.fn()
    const onPreviewValueChange = vi.fn()
    const { user } = await render(
      <Rating.Root
        aria-label="Rating"
        max={3}
        valueChangeAction={action}
        onPreviewValueChange={onPreviewValueChange}
      >
        <Stars />
      </Rating.Root>,
    )

    await hover(star(2))
    expect(onPreviewValueChange).toHaveBeenCalled()
    expect(root()).toHaveAttribute('data-previewing')
    expect(action).not.toHaveBeenCalled()
    expect(root()).not.toHaveAttribute('data-pending')

    await user.click(star(2))
    expect(action.mock.calls.map((call) => call[0])).toEqual([2])
  })

  it('runs with null for Clear and shows the confirmed rating again after a rejection', async () => {
    const run = deferred()
    const action = vi.fn(() => run.promise)
    const { user } = await render(
      <Rating.Root
        aria-label="Rating"
        max={3}
        defaultValue={2}
        valueChangeAction={action}
        onActionError={() => {}}
      >
        <Stars />
      </Rating.Root>,
    )

    await user.click(screen.getByTestId('clear'))
    expect((action.mock.calls as unknown[][]).map((call) => call[0])).toEqual([null])
    expect(checked()).toBe('')

    run.reject(new Error('offline'))
    await settle()
    expect(checked()).toBe('star-2')
  })

  it('runs with null when a press on the checked star clears it', async () => {
    const action = vi.fn()
    const { user } = await render(
      <Rating.Root
        aria-label="Rating"
        max={3}
        defaultValue={2}
        allowClear
        valueChangeAction={action}
      >
        <Stars />
      </Rating.Root>,
    )

    await user.click(star(2))
    expect(action.mock.calls.map((call) => call[0])).toEqual([null])
    expect(checked()).toBe('')
  })

  it('marks every part with data-pending and submits the shown rating', async () => {
    const run = deferred()
    const { user } = await render(
      <form data-testid="form">
        <Rating.Root
          aria-label="Rating"
          name="quality"
          max={3}
          defaultValue={1}
          valueChangeAction={() => run.promise}
          onActionError={() => {}}
        >
          <Stars />
        </Rating.Root>
      </form>,
    )
    const parts = () => [
      root(),
      star(1),
      star(3),
      screen.getByTestId('value'),
      screen.getByTestId('clear'),
    ]
    const pending = () => parts().map((part) => part.hasAttribute('data-pending'))
    expect(pending()).toEqual([false, false, false, false, false])

    await user.click(star(3))
    expect(pending()).toEqual([true, true, true, true, true])
    expect(submitted()).toEqual([['quality', '3']])

    run.reject(new Error('offline'))
    await settle()
    expect(pending()).toEqual([false, false, false, false, false])
    expect(submitted()).toEqual([['quality', '1']])
  })
})
