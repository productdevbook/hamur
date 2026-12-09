<script lang="ts">
  import { FloatingPanel } from '../../src/floating-panel'

  let { onHandle, onOpenChange }: { onHandle?: (handle: any) => void; onOpenChange?: any } = $props()
  const handle = FloatingPanel.createHandle()
  // svelte-ignore state_referenced_locally
  onHandle?.(handle)
</script>

<FloatingPanel.Trigger data-testid="trigger-a" id="a" {handle} payload="Alpha">A</FloatingPanel.Trigger>
<FloatingPanel.Trigger data-testid="trigger-b" id="b" {handle} payload="Beta">B</FloatingPanel.Trigger>
<FloatingPanel.Root {handle} {onOpenChange}>
  {#snippet children({ payload }: any)}
    <FloatingPanel.Portal>
      <FloatingPanel.Popup data-testid="popup">
        <span data-testid="payload">{payload ?? ''}</span>
        <FloatingPanel.Close data-testid="close">Close</FloatingPanel.Close>
      </FloatingPanel.Popup>
    </FloatingPanel.Portal>
  {/snippet}
</FloatingPanel.Root>
