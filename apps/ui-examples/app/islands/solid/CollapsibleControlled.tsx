import { createSignal } from 'solid-js'
import { Collapsible } from '@hamur/ui-solid/collapsible'
import { play } from './_play'

export default function CollapsibleControlledExample() {
  const [open, setOpen] = createSignal(false)
  return (
    <div class="stack">
      <Collapsible.Root
        class="collapsible"
        open={open()}
        {...play('Root', { onOpenChange: (next: boolean) => setOpen(next) })}
      >
        <Collapsible.Trigger class="button" {...play('Trigger')}>
          Delivery notes
        </Collapsible.Trigger>
        <Collapsible.Panel class="collapsible-panel" {...play('Panel')}>
          <p class="collapsible-note">
            Leave the parcel with the neighbour at number 12 if nobody answers.
          </p>
          <button type="button" class="button" onClick={() => setOpen(false)}>
            Done
          </button>
        </Collapsible.Panel>
      </Collapsible.Root>
      <div class="row">
        <button type="button" class="button" onClick={() => setOpen(true)}>
          Open
        </button>
        <button type="button" class="button" onClick={() => setOpen(false)}>
          Close
        </button>
      </div>
      <p class="muted">Panel is {open() ? 'open' : 'closed'}</p>
    </div>
  )
}
