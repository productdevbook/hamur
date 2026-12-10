<script lang="ts">
  import { Dialog } from '../../src/dialog'
  import { Popover } from '../../src/popover'

  const dialog = Dialog.createHandle()
</script>

<Popover.Root defaultOpen>
  <Popover.Trigger>Popover trigger</Popover.Trigger>
  <Popover.Portal>
    <Popover.Positioner>
      <Popover.Popup data-testid="popover">
        <Dialog.Root handle={dialog} modal={false}>
          <Dialog.Trigger handle={dialog}>Dialog trigger 1</Dialog.Trigger>
          <Dialog.Trigger handle={dialog}>Dialog trigger 2</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Popup data-testid="dialog">Dialog</Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      </Popover.Popup>
    </Popover.Positioner>
  </Popover.Portal>
</Popover.Root>
