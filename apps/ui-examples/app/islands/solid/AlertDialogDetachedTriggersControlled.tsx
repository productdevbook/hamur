import { createSignal } from 'solid-js'
import { AlertDialog } from '@hamur/ui-solid/alert-dialog'
import type { AlertDialogChangeEventDetails } from '@hamur/ui-solid/alert-dialog'

type AlertPayload = { message: string }

const demoAlertDialog = AlertDialog.createHandle<AlertPayload>()

export default function AlertDialogDetachedTriggersControlledExample() {
  const [open, setOpen] = createSignal(false)
  const [triggerId, setTriggerId] = createSignal<string | null>(null)

  const handleOpenChange = (isOpen: boolean, eventDetails: AlertDialogChangeEventDetails) => {
    setOpen(isOpen)
    setTriggerId(eventDetails.trigger?.id ?? null)
  }

  return (
    <>
      <div class="button-row">
        <AlertDialog.Trigger
          class="button danger"
          handle={demoAlertDialog}
          id="alert-trigger-1"
          payload={{ message: 'Discard draft?' }}
        >
          Discard
        </AlertDialog.Trigger>
        <AlertDialog.Trigger
          class="button danger"
          handle={demoAlertDialog}
          id="alert-trigger-2"
          payload={{ message: 'Delete project?' }}
        >
          Delete
        </AlertDialog.Trigger>
        <AlertDialog.Trigger
          class="button"
          handle={demoAlertDialog}
          id="alert-trigger-3"
          payload={{ message: 'Sign out?' }}
        >
          Sign out
        </AlertDialog.Trigger>
        <button
          class="button"
          type="button"
          onClick={() => {
            setTriggerId('alert-trigger-2')
            setOpen(true)
          }}
        >
          Open programmatically
        </button>
      </div>

      <AlertDialog.Root
        handle={demoAlertDialog}
        open={open()}
        onOpenChange={handleOpenChange}
        triggerId={triggerId()}
      >
        {(arg) => (
          <AlertDialog.Portal>
            <AlertDialog.Backdrop class="backdrop" />
            <AlertDialog.Popup class="dialog">
              <div class="dialog-intro">
                <AlertDialog.Title class="dialog-title">
                  {(arg.payload as AlertPayload | undefined)?.message ?? 'Are you sure?'}
                </AlertDialog.Title>
                <AlertDialog.Description class="muted">
                  This action cannot be undone.
                </AlertDialog.Description>
              </div>
              <div class="actions">
                <AlertDialog.Close class="button">Cancel</AlertDialog.Close>
                <AlertDialog.Close class="button danger">Confirm</AlertDialog.Close>
              </div>
            </AlertDialog.Popup>
          </AlertDialog.Portal>
        )}
      </AlertDialog.Root>
    </>
  )
}
