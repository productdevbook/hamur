import { createSignal } from 'solid-js'
import { Collapsible } from '@hamur/ui-solid/collapsible'
import { play } from '../play'

export default function CollapsibleExample() {
  const [open, setOpen] = createSignal(false)
  return (
    <div class="stack">
      <Collapsible.Root
        class="collapsible"
        {...play('Root', { onOpenChange: (next: boolean) => setOpen(next) })}
      >
        <Collapsible.Trigger class="button" {...play('Trigger')}>
          Recovery keys
        </Collapsible.Trigger>
        <Collapsible.Panel class="collapsible-panel" {...play('Panel')}>
          <ul class="keys">
            <li>alien-bean-pasta</li>
            <li>wasp-eagle-engine</li>
            <li>ping-pong-table</li>
          </ul>
        </Collapsible.Panel>
      </Collapsible.Root>
      <p class="muted">Panel is {open() ? 'open' : 'closed'}</p>
    </div>
  )
}
