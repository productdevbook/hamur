import * as React from 'react'
import { AlertDialog } from '@hamur/ui-react/alert-dialog'

type AlertPayload = { message: string }

const demoAlertDialog = AlertDialog.createHandle<AlertPayload>()

export default function AlertDialogDetachedTriggersControlledExample() {
  const [open, setOpen] = React.useState(false)
  const [triggerId, setTriggerId] = React.useState<string | null>(null)

  const handleOpenChange = (isOpen: boolean, eventDetails: AlertDialog.Root.ChangeEventDetails) => {
    setOpen(isOpen)
    setTriggerId(eventDetails.trigger?.id ?? null)
  }

  return (
    <React.Fragment>
      <div className="button-row">
        <AlertDialog.Trigger
          className="button danger"
          handle={demoAlertDialog}
          id="alert-trigger-1"
          payload={{ message: 'Discard draft?' }}
        >
          Discard
        </AlertDialog.Trigger>
        <AlertDialog.Trigger
          className="button danger"
          handle={demoAlertDialog}
          id="alert-trigger-2"
          payload={{ message: 'Delete project?' }}
        >
          Delete
        </AlertDialog.Trigger>
        <AlertDialog.Trigger
          className="button"
          handle={demoAlertDialog}
          id="alert-trigger-3"
          payload={{ message: 'Sign out?' }}
        >
          Sign out
        </AlertDialog.Trigger>
        <button
          className="button"
          type="button"
          onClick={() => {
            setTriggerId('alert-trigger-2')
            setOpen(true)
          }}
        >
          Open programmatically
        </button>
      </div>

      <AlertDialog.Root<AlertPayload>
        handle={demoAlertDialog}
        open={open}
        onOpenChange={handleOpenChange}
        triggerId={triggerId}
      >
        {({ payload }) => (
          <AlertDialog.Portal>
            <AlertDialog.Backdrop className="backdrop" />
            <AlertDialog.Popup className="dialog">
              <div className="dialog-intro">
                <AlertDialog.Title className="dialog-title">
                  {payload?.message ?? 'Are you sure?'}
                </AlertDialog.Title>
                <AlertDialog.Description className="muted">
                  This action cannot be undone.
                </AlertDialog.Description>
              </div>
              <div className="actions">
                <AlertDialog.Close className="button">Cancel</AlertDialog.Close>
                <AlertDialog.Close className="button danger">Confirm</AlertDialog.Close>
              </div>
            </AlertDialog.Popup>
          </AlertDialog.Portal>
        )}
      </AlertDialog.Root>
    </React.Fragment>
  )
}
