<script lang="ts" module>
  import { Dialog } from '@hamur/ui-svelte/dialog'

  const demoDialog = Dialog.createHandle()
</script>

<Dialog.Trigger class="button" handle={demoDialog}>View notifications</Dialog.Trigger>

<Dialog.Root handle={demoDialog}>
  <Dialog.Portal>
    <Dialog.Backdrop class="backdrop" />
    <Dialog.Popup class="dialog">
      <div class="dialog-intro">
        <Dialog.Title class="dialog-title">Notifications</Dialog.Title>
        <Dialog.Description class="muted">You are all caught up. Good job!</Dialog.Description>
      </div>
      <div class="actions">
        <Dialog.Close class="button">Close</Dialog.Close>
      </div>
    </Dialog.Popup>
  </Dialog.Portal>
</Dialog.Root>
