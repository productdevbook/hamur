import { Dialog } from '@hamur/ui-react/dialog'

interface Props {
  open: boolean
  onOpenChange: (open: boolean, details: Dialog.Root.ChangeEventDetails) => void
  container: HTMLElement
}

// Controlled: the compare page owns `open` and hears every change with its reason.
export default function CompareDialog({ open, onOpenChange, container }: Props) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange} modal={false} disablePointerDismissal>
      <Dialog.Trigger className="button">Open dialog</Dialog.Trigger>
      <Dialog.Portal container={container} keepMounted>
        <Dialog.Backdrop className="backdrop" />
        <Dialog.Popup className="dialog">
          <Dialog.Title className="dialog-title">Discard draft?</Dialog.Title>
          <Dialog.Description className="muted">
            Your changes will be lost. This cannot be undone.
          </Dialog.Description>
          <div className="actions">
            <Dialog.Close className="button">Keep editing</Dialog.Close>
            <Dialog.Close className="button danger">Discard</Dialog.Close>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
