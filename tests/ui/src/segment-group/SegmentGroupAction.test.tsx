import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { screen } from '@mui/internal-test-utils'
import { SegmentGroup } from '@base-ui/react/segment-group'
import { createRenderer } from '#test-utils'
import { deferred, describeActionContract, settle } from '../action-contract'

const root = () => screen.getByRole('radiogroup')
const segments = () => screen.getAllByRole('radio')
const checked = () =>
  segments()
    .filter((segment) => segment.getAttribute('aria-checked') === 'true')
    .map((segment) => segment.textContent)
    .join(',')
const submitted = () =>
  Array.from(new FormData(screen.getByTestId('form') as HTMLFormElement).entries())

function Segments() {
  return (
    <React.Fragment>
      <SegmentGroup.Indicator data-testid="indicator" />
      <SegmentGroup.Item value="a">A</SegmentGroup.Item>
      <SegmentGroup.Item value="b">B</SegmentGroup.Item>
      <SegmentGroup.Item value="c">C</SegmentGroup.Item>
    </React.Fragment>
  )
}

function Controlled(props: { save: (value: string) => Promise<void>; update: boolean }) {
  const [value, setValue] = React.useState<string | null>(null)
  return (
    <SegmentGroup.Root
      aria-label="View"
      value={value}
      valueChangeAction={async (next: string) => {
        await props.save(next)
        if (props.update) setValue(next)
      }}
    >
      <Segments />
    </SegmentGroup.Root>
  )
}

describeActionContract({
  title: '<SegmentGroup.Root /> prop: valueChangeAction',
  actionProp: 'valueChangeAction',
  changeProp: 'onValueChange',
  render: (props) => (
    <SegmentGroup.Root aria-label="View" {...props}>
      <Segments />
    </SegmentGroup.Root>
  ),
  renderControlled: (props) => <Controlled {...props} />,
  targets: segments,
  root,
  shown: checked,
  presses: [0, 1, 2],
  values: ['a', 'b', 'c'],
  shownAfter: ['A', 'B', 'C'],
  initial: '',
  blocked: { disabled: true },
})

describe('<SegmentGroup.Root /> prop: valueChangeAction, parts and form', () => {
  const { render } = createRenderer()

  it('submits the shown value: the new one while pending, the confirmed one after a rollback', async () => {
    const run = deferred()
    const { user } = await render(
      <form data-testid="form">
        <SegmentGroup.Root
          aria-label="View"
          name="view"
          defaultValue="a"
          valueChangeAction={() => run.promise}
          onActionError={() => {}}
        >
          <Segments />
        </SegmentGroup.Root>
      </form>,
    )
    expect(submitted()).toEqual([['view', 'a']])

    await user.click(screen.getByText('B'))
    expect(checked()).toBe('B')
    expect(submitted()).toEqual([['view', 'b']])

    run.reject(new Error('offline'))
    await settle()
    expect(checked()).toBe('A')
    expect(submitted()).toEqual([['view', 'a']])
  })

  it('marks the Indicator with data-pending while a run is pending', async () => {
    const run = deferred()
    const { user } = await render(
      <SegmentGroup.Root aria-label="View" defaultValue="a" valueChangeAction={() => run.promise}>
        <Segments />
      </SegmentGroup.Root>,
    )
    expect(screen.getByTestId('indicator')).not.toHaveAttribute('data-pending')

    await user.click(screen.getByText('B'))
    expect(screen.getByTestId('indicator')).toHaveAttribute('data-pending')

    run.resolve()
    await settle()
    expect(screen.getByTestId('indicator')).not.toHaveAttribute('data-pending')
  })

  it('does not warn about a missing onValueChange for a controlled group with an action', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    await render(<Controlled save={async () => {}} update />)
    await settle()
    expect(warn.mock.calls.flat().join('\n')).not.toContain('without `onValueChange`')
    warn.mockRestore()
  })
})
