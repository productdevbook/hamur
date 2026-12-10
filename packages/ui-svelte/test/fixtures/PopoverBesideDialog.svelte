<script lang="ts">
  import { Dialog } from '../../src/dialog'
  import { Popover } from '../../src/popover'

  let { nestedOpen, popoverOpen, onPopoverOpenChange }: any = $props()
</script>

<Dialog.Root defaultOpen modal={false}>
  <Dialog.Portal>
    <Dialog.Popup initialFocus={false} data-testid="parent">
      <Dialog.Root open={nestedOpen} modal={false}>
        <Dialog.Portal>
          <Dialog.Popup initialFocus={false} data-testid="nested" />
        </Dialog.Portal>
      </Dialog.Root>
    </Dialog.Popup>
  </Dialog.Portal>
</Dialog.Root>
<Popover.Root open={popoverOpen} onOpenChange={onPopoverOpenChange}>
  <Popover.Portal>
    <Popover.Positioner>
      <Popover.Popup initialFocus={false} data-testid="popover" />
    </Popover.Positioner>
  </Popover.Portal>
</Popover.Root>
