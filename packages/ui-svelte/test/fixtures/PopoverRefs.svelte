<script lang="ts">
  import { Popover } from '../../src/popover'

  let { title }: { title?: { id?: string } | undefined } = $props()
</script>

<Popover.Root>
  <Popover.Trigger data-testid="trigger">Open</Popover.Trigger>
  <Popover.Portal>
    <Popover.Positioner>
      <Popover.Popup data-testid="popup">
        {#if title}
          <Popover.Title {...title}>Title</Popover.Title>
        {/if}
        <Popover.Description id="description">Description</Popover.Description>
      </Popover.Popup>
    </Popover.Positioner>
  </Popover.Portal>
</Popover.Root>
