import * as React from 'react'
import { screen } from '@mui/internal-test-utils'
import { Checkbox } from '@base-ui/react/checkbox'
import { CheckboxGroup } from '@base-ui/react/checkbox-group'
import { describeActionContract } from '../action-contract'

const root = () => screen.getByRole('group')
const boxes = () => screen.getAllByRole('checkbox')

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
