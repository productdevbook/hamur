import * as React from 'react'
import { screen } from '@mui/internal-test-utils'
import { Toggle } from '@base-ui/react/toggle'
import { ToggleGroup } from '@base-ui/react/toggle-group'
import { describeActionContract } from '../action-contract'

const root = () => screen.getByRole('group')
const buttons = () => screen.getAllByRole('button')

function Items() {
  return (
    <React.Fragment>
      <Toggle value="a">A</Toggle>
      <Toggle value="b">B</Toggle>
      <Toggle value="c">C</Toggle>
    </React.Fragment>
  )
}

function Controlled(props: { save: (value: string[]) => Promise<void>; update: boolean }) {
  const [value, setValue] = React.useState<string[]>([])
  return (
    <ToggleGroup
      value={value}
      valueChangeAction={async (next: string[]) => {
        await props.save(next)
        if (props.update) setValue(next)
      }}
    >
      <Items />
    </ToggleGroup>
  )
}

describeActionContract({
  title: '<ToggleGroup /> prop: valueChangeAction',
  actionProp: 'valueChangeAction',
  changeProp: 'onValueChange',
  render: (props) => (
    <ToggleGroup {...props}>
      <Items />
    </ToggleGroup>
  ),
  renderControlled: (props) => <Controlled {...props} />,
  targets: buttons,
  root,
  shown: () =>
    buttons()
      .filter((button) => button.getAttribute('aria-pressed') === 'true')
      .map((button) => button.textContent)
      .join(','),
  presses: [0, 1, 2],
  values: [['a'], ['b'], ['c']],
  shownAfter: ['A', 'B', 'C'],
  initial: '',
  blocked: { disabled: true },
})
