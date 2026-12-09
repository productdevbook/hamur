import { AlertDialog } from '@hamur/ui-solid/alert-dialog'

const demoAlertDialog = AlertDialog.createHandle()

export default function AlertDialogDetachedTriggersSimpleExample() {
  return (
    <>
      <AlertDialog.Trigger class="button danger" handle={demoAlertDialog}>
        Discard draft
      </AlertDialog.Trigger>

      <AlertDialog.Root handle={demoAlertDialog}>
        <AlertDialog.Portal>
          <AlertDialog.Backdrop class="backdrop" />
          <AlertDialog.Popup class="dialog">
            <div class="dialog-intro">
              <AlertDialog.Title class="dialog-title">Discard draft?</AlertDialog.Title>
              <AlertDialog.Description class="muted">
                This action cannot be undone.
              </AlertDialog.Description>
            </div>
            <div class="actions">
              <AlertDialog.Close class="button">Cancel</AlertDialog.Close>
              <AlertDialog.Close class="button danger">Discard</AlertDialog.Close>
            </div>
          </AlertDialog.Popup>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </>
  )
}
