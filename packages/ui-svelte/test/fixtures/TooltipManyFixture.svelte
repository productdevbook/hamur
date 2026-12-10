<script lang="ts">
  import { Tooltip } from '../../src/tooltip'

  let { count }: { count: number } = $props()
</script>

{#each Array.from({ length: count }, (_, index) => index) as index (index)}
  <Tooltip.Root>
    <Tooltip.Trigger data-testid={`trigger-${index}`} delay={0}>Trigger</Tooltip.Trigger>
    <Tooltip.Portal>
      <Tooltip.Positioner>
        <Tooltip.Popup data-testid={`popup-${index}`}>Content</Tooltip.Popup>
      </Tooltip.Positioner>
    </Tooltip.Portal>
  </Tooltip.Root>
{/each}
