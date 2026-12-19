import * as React from 'react'
import { Collapsible } from '@hamur/ui-react/collapsible'
import { play } from './_play'

export default function CollapsibleControlledExample() {
  const [open, setOpen] = React.useState(false)
  return (
    <div className="stack">
      <Collapsible.Root
        className="collapsible"
        open={open}
        {...play('Root', { onOpenChange: setOpen })}
      >
        <Collapsible.Trigger className="button" {...play('Trigger')}>
          Delivery notes
        </Collapsible.Trigger>
        <Collapsible.Panel className="collapsible-panel" {...play('Panel')}>
          <p className="collapsible-note">
            Leave the parcel with the neighbour at number 12 if nobody answers.
          </p>
          <button type="button" className="button" onClick={() => setOpen(false)}>
            Done
          </button>
        </Collapsible.Panel>
      </Collapsible.Root>
      <div className="row">
        <button type="button" className="button" onClick={() => setOpen(true)}>
          Open
        </button>
        <button type="button" className="button" onClick={() => setOpen(false)}>
          Close
        </button>
      </div>
      <p className="muted">Panel is {open ? 'open' : 'closed'}</p>
    </div>
  )
}
