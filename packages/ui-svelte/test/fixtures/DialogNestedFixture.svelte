<script lang="ts">
  import { Dialog } from '../../src/dialog'
</script>

<Dialog.Root defaultOpen>
  <Dialog.Portal>
    <Dialog.Popup data-testid="outer">
      <Dialog.Root>
        <Dialog.Trigger data-testid="inner-trigger">Open inner</Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Popup data-testid="inner">
            <Dialog.Close data-testid="inner-close">Close inner</Dialog.Close>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </Dialog.Popup>
  </Dialog.Portal>
</Dialog.Root>
