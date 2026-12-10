<script lang="ts">
  import { Collapsible } from '@hamur/ui-svelte/collapsible'
  import { play } from './_play'

  let open = $state(false)
</script>

<div class="stack">
  <Collapsible.Root class="collapsible" {...play('Root', { onOpenChange: (next: boolean) => (open = next) })}>
    <Collapsible.Trigger class="button" {...play('Trigger')}>Recovery keys</Collapsible.Trigger>
    <Collapsible.Panel class="collapsible-panel" {...play('Panel')}>
      <ul class="keys">
        <li>alien-bean-pasta</li>
        <li>wasp-eagle-engine</li>
        <li>ping-pong-table</li>
      </ul>
    </Collapsible.Panel>
  </Collapsible.Root>
  <p class="muted">Panel is {open ? 'open' : 'closed'}</p>
</div>
