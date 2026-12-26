import * as React from 'react'
import { describe, expect, it } from 'vitest'
import { createRenderer } from '#test-utils'
import { screen } from '@mui/internal-test-utils'
import { Checkbox } from '@base-ui/react/checkbox'
import { CheckboxGroup } from '@base-ui/react/checkbox-group'
import { describeActionContract } from '../action-contract'

const root = () => screen.getByRole('group')
const boxes = () => screen.getAllByRole('checkbox')

function WithParent(props: { disabled?: boolean; readOnly?: boolean }) {
  return (
    <CheckboxGroup allValues={['a', 'b']} defaultValue={[]}>
      <Checkbox.Root parent aria-label="All" />
      <Checkbox.Root value="a" aria-label="a" {...props} />
      <Checkbox.Root value="b" aria-label="b" />
    </CheckboxGroup>
  )
}

describe('CheckboxGroup parent', () => {
  const { render } = createRenderer()

  it('leaves a read-only child unchecked', async () => {
    const { user } = await render(<WithParent readOnly />)
    await user.click(boxes()[0])
    expect(boxes()[1]).toHaveAttribute('aria-checked', 'false')
    expect(boxes()[2]).toHaveAttribute('aria-checked', 'true')
  })

  it('keeps a selected child checked when it becomes disabled', async () => {
    const { user, setProps } = await render(<WithParent disabled={false} />)
    await user.click(boxes()[0])
    expect(boxes()[1]).toHaveAttribute('aria-checked', 'true')
    await setProps({ disabled: true })
    await user.click(boxes()[0])
    expect(boxes()[1]).toHaveAttribute('aria-checked', 'true')
    expect(boxes()[2]).toHaveAttribute('aria-checked', 'false')
  })
})

function Items() {
  return (
    <React.Fragment>
      <Checkbox.Root value="a" aria-label="a" />
      <Checkbox.Root value="b" aria-label="b" />
      <Checkbox.Root value="c" aria-label="c" />
    </React.Fragment>
  )
}

function Controlled(props: { save: (value: string[]) => Promise<void>; update: boolean }) {
  const [value, setValue] = React.useState<string[]>([])
  return (
    <CheckboxGroup
      value={value}
      valueChangeAction={async (next: string[]) => {
        await props.save(next)
        if (props.update) setValue(next)
      }}
    >
      <Items />
    </CheckboxGroup>
  )
}

describeActionContract({
  title: '<CheckboxGroup /> prop: valueChangeAction',
  actionProp: 'valueChangeAction',
  changeProp: 'onValueChange',
  render: (props) => (
    <CheckboxGroup {...props}>
      <Items />
    </CheckboxGroup>
  ),
  renderControlled: (props) => <Controlled {...props} />,
  targets: boxes,
  root,
  shown: () =>
    boxes()
      .filter((box) => box.getAttribute('aria-checked') === 'true')
      .map((box) => box.getAttribute('aria-label'))
      .join(','),
  presses: [0, 1, 2],
  values: [['a'], ['a', 'b'], ['a', 'b', 'c']],
  shownAfter: ['a', 'a,b', 'a,b,c'],
  initial: '',
  blocked: { disabled: true },
})
