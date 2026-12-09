<script lang="ts">
  import { Dialog } from '@hamur/ui-svelte/dialog'
  import type { DialogChangeEventDetails } from '@hamur/ui-svelte/dialog'

  // Controlled: the compare page owns `open` and hears every change with its reason.
  let {
    open,
    onOpenChange,
    container,
  }: {
    open: boolean
    onOpenChange: (open: boolean, details: DialogChangeEventDetails) => void
    container: HTMLElement
  } = $props()
</script>

<Dialog.Root {open} {onOpenChange} modal={false} disablePointerDismissal>
  <Dialog.Trigger class="button">Open dialog</Dialog.Trigger>
  <Dialog.Portal {container} keepMounted>
    <Dialog.Backdrop class="backdrop" />
    <Dialog.Popup class="dialog">
      <Dialog.Title class="dialog-title">Discard draft?</Dialog.Title>
      <Dialog.Description class="muted">
        Your changes will be lost. This cannot be undone.
      </Dialog.Description>
      <div class="actions">
        <Dialog.Close class="button">Keep editing</Dialog.Close>
        <Dialog.Close class="button danger">Discard</Dialog.Close>
      </div>
    </Dialog.Popup>
  </Dialog.Portal>
</Dialog.Root>
