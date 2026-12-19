import { createSignal } from 'solid-js'
import { Collapsible } from '@hamur/ui-solid/collapsible'
import { play } from './_play'

export default function CollapsibleHiddenUntilFoundExample() {
  const [open, setOpen] = createSignal(false)
  return (
    <div class="stack">
      <Collapsible.Root
        class="collapsible"
        {...play('Root', { onOpenChange: (next: boolean) => setOpen(next) })}
      >
        <Collapsible.Trigger class="button" {...play('Trigger')}>
          Billing details
        </Collapsible.Trigger>
        <Collapsible.Panel class="collapsible-panel" hiddenUntilFound {...play('Panel')}>
          <p class="collapsible-note">
            Invoices are issued on the first of each month and are due within 14 days. Pay by card
            or bank transfer.
          </p>
        </Collapsible.Panel>
      </Collapsible.Root>
      <p class="muted">
        Panel is {open() ? 'open' : 'closed'}. Search the page for “bank transfer” and it opens.
      </p>
    </div>
  )
}
