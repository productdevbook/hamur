<script lang="ts">
  import { Popover } from '../../src/popover'

  let { count }: { count: number } = $props()
</script>

{#each Array.from({ length: count }, (_, index) => index) as index (index)}
  <Popover.Root>
    <Popover.Trigger data-testid={`trigger-${index}`}>Open</Popover.Trigger>
    <Popover.Portal>
      <Popover.Positioner>
        <Popover.Popup data-testid={`popup-${index}`}>Content</Popover.Popup>
      </Popover.Positioner>
    </Popover.Portal>
  </Popover.Root>
{/each}
