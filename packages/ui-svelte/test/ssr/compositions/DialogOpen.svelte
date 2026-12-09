<script lang="ts">
  import { Dialog } from '../../../src/dialog'
</script>

<Dialog.Root defaultOpen>
  <Dialog.Trigger>Open dialog</Dialog.Trigger>
  <Dialog.Portal>
    <Dialog.Backdrop />
    <Dialog.Viewport>
      <Dialog.Popup>
        <Dialog.Title>Notifications</Dialog.Title>
        <Dialog.Description>You are all caught up.</Dialog.Description>
        <Dialog.Close>Close</Dialog.Close>
      </Dialog.Popup>
    </Dialog.Viewport>
  </Dialog.Portal>
</Dialog.Root>
