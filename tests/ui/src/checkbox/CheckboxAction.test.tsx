import * as React from 'react'
import { screen } from '@mui/internal-test-utils'
import { Checkbox } from '@base-ui/react/checkbox'
import { describeActionContract } from '../action-contract'

const root = () => screen.getByRole('checkbox')

function Controlled(props: { save: (value: boolean) => Promise<void>; update: boolean }) {
  const [checked, setChecked] = React.useState(false)
  return (
    <Checkbox.Root
      checked={checked}
      checkedChangeAction={async (next: boolean) => {
        await props.save(next)
        if (props.update) setChecked(next)
      }}
    />
  )
}

describeActionContract({
  title: '<Checkbox.Root /> prop: checkedChangeAction',
  actionProp: 'checkedChangeAction',
  changeProp: 'onCheckedChange',
  render: (props) => (
    <Checkbox.Root {...props}>
      <Checkbox.Indicator />
    </Checkbox.Root>
  ),
  renderControlled: (props) => <Controlled {...props} />,
  targets: () => [root()],
  root,
  shown: () => root().getAttribute('aria-checked') ?? '',
  presses: [0, 0, 0],
  values: [true, false, true],
  shownAfter: ['true', 'false', 'true'],
  initial: 'false',
  blocked: { disabled: true },
})
