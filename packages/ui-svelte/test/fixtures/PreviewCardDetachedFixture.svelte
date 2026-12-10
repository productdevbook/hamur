<script lang="ts">
  import { PreviewCard, createPreviewCardHandle } from '../../src/preview-card'

  let { onOpenChange }: { onOpenChange?: (open: boolean) => void } = $props()
  const handle = createPreviewCardHandle<string>()
</script>

<PreviewCard.Trigger data-testid="trigger-a" id="a" {handle} payload="Alpha" delay={0} closeDelay={0}>
  A
</PreviewCard.Trigger>
<PreviewCard.Trigger data-testid="trigger-b" id="b" {handle} payload="Beta" delay={0} closeDelay={0}>
  B
</PreviewCard.Trigger>
<PreviewCard.Root {handle} {onOpenChange}>
  {#snippet children({ payload })}
    <PreviewCard.Portal>
      <PreviewCard.Positioner>
        <PreviewCard.Popup data-testid="popup">{payload}</PreviewCard.Popup>
      </PreviewCard.Positioner>
    </PreviewCard.Portal>
  {/snippet}
</PreviewCard.Root>
<button data-testid="open-b" onclick={() => handle.open('b')}>Open B</button>
<button data-testid="close" onclick={() => handle.close()}>Close</button>
