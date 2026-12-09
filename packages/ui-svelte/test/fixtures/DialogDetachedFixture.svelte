<script lang="ts">
  import { Dialog } from '../../src/dialog'

  const handle = Dialog.createHandle<string>()
  let { exposeHandle }: { exposeHandle?: (handle: any) => void } = $props()
  // svelte-ignore state_referenced_locally
  exposeHandle?.(handle)
</script>

<Dialog.Trigger {handle} payload="one" data-testid="detached">Open</Dialog.Trigger>
<Dialog.Root {handle}>
  {#snippet children({ payload })}
    <Dialog.Portal>
      <Dialog.Popup data-testid="popup">{payload}</Dialog.Popup>
    </Dialog.Portal>
  {/snippet}
</Dialog.Root>
