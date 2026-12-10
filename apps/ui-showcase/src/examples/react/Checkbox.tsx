import * as React from 'react'
import { Checkbox } from '@hamur/ui-react/checkbox'
import { play } from '../play'

export default function CheckboxExample() {
  const [accepted, setAccepted] = React.useState(false)
  return (
    <div className="stack">
      <label className="row">
        <Checkbox.Root className="checkbox" {...play('Root', { onCheckedChange: setAccepted })}>
          <Checkbox.Indicator className="checkbox-indicator" {...play('Indicator')}>
            ✓
          </Checkbox.Indicator>
        </Checkbox.Root>
        Accept the terms
      </label>
      <label className="row">
        <Checkbox.Root className="checkbox" defaultChecked {...play('Root')}>
          <Checkbox.Indicator className="checkbox-indicator" {...play('Indicator')}>
            ✓
          </Checkbox.Indicator>
        </Checkbox.Root>
        Send me updates
      </label>
      <label className="row">
        <Checkbox.Root className="checkbox" disabled {...play('Root')}>
          <Checkbox.Indicator className="checkbox-indicator" {...play('Indicator')}>
            ✓
          </Checkbox.Indicator>
        </Checkbox.Root>
        Disabled
      </label>
      <p className="muted">The terms are {accepted ? 'accepted' : 'not accepted'}</p>
    </div>
  )
}
