import * as React from 'react'
import { Collapsible } from '@hamur/ui-react/collapsible'
import { play } from '../play'

export default function CollapsibleExample() {
  const [open, setOpen] = React.useState(false)
  return (
    <div className="stack">
      <Collapsible.Root className="collapsible" {...play('Root', { onOpenChange: setOpen })}>
        <Collapsible.Trigger className="button" {...play('Trigger')}>
          Recovery keys
        </Collapsible.Trigger>
        <Collapsible.Panel className="collapsible-panel" {...play('Panel')}>
          <ul className="keys">
            <li>alien-bean-pasta</li>
            <li>wasp-eagle-engine</li>
            <li>ping-pong-table</li>
          </ul>
        </Collapsible.Panel>
      </Collapsible.Root>
      <p className="muted">Panel is {open ? 'open' : 'closed'}</p>
    </div>
  )
}
