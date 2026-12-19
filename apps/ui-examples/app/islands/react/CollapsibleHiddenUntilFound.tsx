import * as React from 'react'
import { Collapsible } from '@hamur/ui-react/collapsible'
import { play } from './_play'

export default function CollapsibleHiddenUntilFoundExample() {
  const [open, setOpen] = React.useState(false)
  return (
    <div className="stack">
      <Collapsible.Root className="collapsible" {...play('Root', { onOpenChange: setOpen })}>
        <Collapsible.Trigger className="button" {...play('Trigger')}>
          Billing details
        </Collapsible.Trigger>
        <Collapsible.Panel className="collapsible-panel" hiddenUntilFound {...play('Panel')}>
          <p className="collapsible-note">
            Invoices are issued on the first of each month and are due within 14 days. Pay by card
            or bank transfer.
          </p>
        </Collapsible.Panel>
      </Collapsible.Root>
      <p className="muted">
        Panel is {open ? 'open' : 'closed'}. Search the page for “bank transfer” and it opens.
      </p>
    </div>
  )
}
