<script lang="ts">
  import { AlertDialog } from '../../src/alert-dialog'
  import { Dialog } from '../../src/dialog'

  let {
    alert = false,
    onHandle,
    onOpenChange,
  }: { alert?: boolean; onHandle?: (handle: any) => void; onOpenChange?: any } = $props()
  // svelte-ignore state_referenced_locally
  const D: any = alert ? AlertDialog : Dialog
  const handle = D.createHandle()
  // svelte-ignore state_referenced_locally
  onHandle?.(handle)
</script>

<D.Trigger data-testid="trigger-a" id="a" {handle} payload="Alpha">A</D.Trigger>
<D.Trigger data-testid="trigger-b" id="b" {handle} payload="Beta">B</D.Trigger>
<D.Root {handle} {onOpenChange}>
  {#snippet children({ payload }: any)}
    <D.Portal>
      <D.Popup data-testid="popup">
        <span data-testid="payload">{payload ?? ''}</span>
        <D.Close data-testid="close">Close</D.Close>
      </D.Popup>
    </D.Portal>
  {/snippet}
</D.Root>
