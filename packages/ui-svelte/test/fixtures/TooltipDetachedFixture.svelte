<script lang="ts">
  import { Tooltip } from '../../src/tooltip'

  let { onHandle, onOpenChange }: { onHandle?: (handle: any) => void; onOpenChange?: any } =
    $props()
  const handle = Tooltip.createHandle<string>()
  // svelte-ignore state_referenced_locally
  onHandle?.(handle)
</script>

<Tooltip.Trigger data-testid="trigger-a" id="a" {handle} payload="Alpha" delay={0}>A</Tooltip.Trigger>
<Tooltip.Trigger data-testid="trigger-b" id="b" {handle} payload="Beta" delay={0}>B</Tooltip.Trigger>
<Tooltip.Root {handle} {onOpenChange}>
  {#snippet children({ payload })}
    <Tooltip.Portal>
      <Tooltip.Positioner>
        <Tooltip.Popup data-testid="popup">{payload}</Tooltip.Popup>
      </Tooltip.Positioner>
    </Tooltip.Portal>
  {/snippet}
</Tooltip.Root>
