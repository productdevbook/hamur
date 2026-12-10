import { Dialog } from '@hamur/ui-solid/dialog'
import type { DialogChangeEventDetails } from '@hamur/ui-solid/dialog'

interface Props {
  open: boolean
  onOpenChange: (open: boolean, details: DialogChangeEventDetails) => void
  container: HTMLElement
}

// Controlled: the compare page owns `open` and hears every change with its reason.
export default function CompareDialog(props: Props) {
  return (
    <Dialog.Root
      open={props.open}
      onOpenChange={props.onOpenChange}
      modal={false}
      disablePointerDismissal
    >
      <Dialog.Trigger class="button">Open dialog</Dialog.Trigger>
      <Dialog.Portal container={props.container} keepMounted>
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
  )
}
