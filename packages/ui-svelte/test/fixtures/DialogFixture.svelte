<script lang="ts">
  import { Dialog } from '../../src/dialog'

  let { rootProps = {}, portalProps = {} }: { rootProps?: Record<string, any>; portalProps?: any } =
    $props()
</script>

<Dialog.Root {...rootProps}>
  <Dialog.Trigger data-testid="trigger">Open</Dialog.Trigger>
  <Dialog.Portal {...portalProps}>
    <Dialog.Backdrop data-testid="backdrop" />
    <Dialog.Popup data-testid="popup">
      <Dialog.Title>Title</Dialog.Title>
      <Dialog.Description>Description</Dialog.Description>
      <Dialog.Close data-testid="close">Close</Dialog.Close>
    </Dialog.Popup>
  </Dialog.Portal>
</Dialog.Root>
