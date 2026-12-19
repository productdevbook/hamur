<script lang="ts">
  import { Collapsible } from '@hamur/ui-svelte/collapsible'
  import { play } from './_play'

  let open = $state(false)
</script>

<div class="stack">
  <Collapsible.Root
    class="collapsible"
    {open}
    {...play('Root', { onOpenChange: (next: boolean) => (open = next) })}
  >
    <Collapsible.Trigger class="button" {...play('Trigger')}>Delivery notes</Collapsible.Trigger>
    <Collapsible.Panel class="collapsible-panel" {...play('Panel')}>
      <p class="collapsible-note">Leave the parcel with the neighbour at number 12 if nobody answers.</p>
      <button type="button" class="button" onclick={() => (open = false)}>Done</button>
    </Collapsible.Panel>
  </Collapsible.Root>
  <div class="row">
    <button type="button" class="button" onclick={() => (open = true)}>Open</button>
    <button type="button" class="button" onclick={() => (open = false)}>Close</button>
  </div>
  <p class="muted">Panel is {open ? 'open' : 'closed'}</p>
</div>
