<script lang="ts">
  import { Drawer } from '../../src/drawer'

  let { onHandle, onOpenChange }: { onHandle?: (handle: any) => void; onOpenChange?: any } =
    $props()
  const handle = Drawer.createHandle()
  // svelte-ignore state_referenced_locally
  onHandle?.(handle)
</script>

<Drawer.Trigger data-testid="trigger-a" id="a" {handle} payload="Alpha">A</Drawer.Trigger>
<Drawer.Trigger data-testid="trigger-b" id="b" {handle} payload="Beta">B</Drawer.Trigger>
<Drawer.Root {handle} {onOpenChange}>
  {#snippet children({ payload }: any)}
    <Drawer.Portal>
      <Drawer.Popup data-testid="popup">
        <span data-testid="payload">{payload ?? ''}</span>
        <Drawer.Close data-testid="close">Close</Drawer.Close>
      </Drawer.Popup>
    </Drawer.Portal>
  {/snippet}
</Drawer.Root>
