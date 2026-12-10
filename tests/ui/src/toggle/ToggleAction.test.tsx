import * as React from 'react'
import { screen } from '@mui/internal-test-utils'
import { Toggle } from '@base-ui/react/toggle'
import { describeActionContract } from '../action-contract'

const root = () => screen.getByRole('button')

function Controlled(props: { save: (value: boolean) => Promise<void>; update: boolean }) {
  const [pressed, setPressed] = React.useState(false)
  return (
    <Toggle
      pressed={pressed}
      pressedChangeAction={async (next: boolean) => {
        await props.save(next)
        if (props.update) setPressed(next)
      }}
    />
  )
}

describeActionContract({
  title: '<Toggle /> prop: pressedChangeAction',
  actionProp: 'pressedChangeAction',
  changeProp: 'onPressedChange',
  render: (props) => <Toggle {...props} />,
  renderControlled: (props) => <Controlled {...props} />,
  targets: () => [root()],
  root,
  shown: () => root().getAttribute('aria-pressed') ?? '',
  presses: [0, 0, 0],
  values: [true, false, true],
  shownAfter: ['true', 'false', 'true'],
  initial: 'false',
  blocked: { disabled: true },
})
