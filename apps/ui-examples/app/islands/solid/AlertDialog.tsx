import { AlertDialog } from '@hamur/ui-solid/alert-dialog'
import { play } from './_play'

export default function AlertDialogExample() {
  return (
    <AlertDialog.Root {...play('Root')}>
      <AlertDialog.Trigger class="button danger" {...play('Trigger')}>
        Delete project
      </AlertDialog.Trigger>
      <AlertDialog.Portal {...play('Portal')}>
        <AlertDialog.Backdrop class="backdrop" {...play('Backdrop')} />
        <AlertDialog.Popup class="dialog" {...play('Popup')}>
          <AlertDialog.Title class="dialog-title" {...play('Title')}>
            Delete this project?
          </AlertDialog.Title>
          <AlertDialog.Description class="muted" {...play('Description')}>
            All of its files and settings will be removed for everyone.
          </AlertDialog.Description>
          <div class="actions">
            <AlertDialog.Close class="button" {...play('Close')}>
              Cancel
            </AlertDialog.Close>
            <AlertDialog.Close class="button danger" {...play('Close')}>
              Delete
            </AlertDialog.Close>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
