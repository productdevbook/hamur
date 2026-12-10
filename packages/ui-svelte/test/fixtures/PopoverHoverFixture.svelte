<script lang="ts">
  import { Popover } from '../../src/popover'

  let wrap: HTMLElement | undefined = $state()
  let shown = $state(true)
</script>

<!-- Nothing follows the Root in the wrapper: React appends the guards it adds later to the
     wrapper, after the portal node. -->
<div bind:this={wrap} data-testid="wrap">
  <button data-testid="outside" onclick={() => (shown = false)}>Outside</button>
  {#if shown}
    <Popover.Root modal={false}>
      <Popover.Trigger data-testid="trigger" openOnHover delay={20}>Open</Popover.Trigger>
      {#if wrap}
        <Popover.Portal container={wrap}>
          <Popover.Positioner>
            <Popover.Popup data-testid="popup">Content</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      {/if}
    </Popover.Root>
  {/if}
</div>
