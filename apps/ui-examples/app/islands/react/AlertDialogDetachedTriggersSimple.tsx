import * as React from 'react'
import { AlertDialog } from '@hamur/ui-react/alert-dialog'

const demoAlertDialog = AlertDialog.createHandle()

export default function AlertDialogDetachedTriggersSimpleExample() {
  return (
    <React.Fragment>
      <AlertDialog.Trigger className="button danger" handle={demoAlertDialog}>
        Discard draft
      </AlertDialog.Trigger>

      <AlertDialog.Root handle={demoAlertDialog}>
        <AlertDialog.Portal>
          <AlertDialog.Backdrop className="backdrop" />
          <AlertDialog.Popup className="dialog">
            <div className="dialog-intro">
              <AlertDialog.Title className="dialog-title">Discard draft?</AlertDialog.Title>
              <AlertDialog.Description className="muted">
                This action cannot be undone.
              </AlertDialog.Description>
            </div>
            <div className="actions">
              <AlertDialog.Close className="button">Cancel</AlertDialog.Close>
              <AlertDialog.Close className="button danger">Discard</AlertDialog.Close>
            </div>
          </AlertDialog.Popup>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </React.Fragment>
  )
}
