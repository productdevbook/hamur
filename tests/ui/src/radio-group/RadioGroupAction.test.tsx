import * as React from 'react'
import { screen } from '@mui/internal-test-utils'
import { Radio } from '@base-ui/react/radio'
import { RadioGroup } from '@base-ui/react/radio-group'
import { describeActionContract } from '../action-contract'

const root = () => screen.getByRole('radiogroup')
const radios = () => screen.getAllByRole('radio')

function Items() {
  return (
    <React.Fragment>
      <Radio.Root value="a" aria-label="a" />
      <Radio.Root value="b" aria-label="b" />
      <Radio.Root value="c" aria-label="c" />
    </React.Fragment>
  )
}

function Controlled(props: { save: (value: string) => Promise<void>; update: boolean }) {
  const [value, setValue] = React.useState<string | null>(null)
  return (
    <RadioGroup
      value={value}
      valueChangeAction={async (next: string) => {
        await props.save(next)
        if (props.update) setValue(next)
      }}
    >
      <Items />
    </RadioGroup>
  )
}

describeActionContract({
  title: '<RadioGroup /> prop: valueChangeAction',
  actionProp: 'valueChangeAction',
  changeProp: 'onValueChange',
  render: (props) => (
    <RadioGroup {...props}>
      <Items />
    </RadioGroup>
  ),
  renderControlled: (props) => <Controlled {...props} />,
  targets: radios,
  root,
  shown: () =>
    radios()
      .filter((radio) => radio.getAttribute('aria-checked') === 'true')
      .map((radio) => radio.getAttribute('aria-label'))
      .join(','),
  presses: [0, 1, 2],
  values: ['a', 'b', 'c'],
  shownAfter: ['a', 'b', 'c'],
  initial: '',
  blocked: { disabled: true },
})
