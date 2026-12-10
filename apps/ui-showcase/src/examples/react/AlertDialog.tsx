import { AlertDialog } from '@hamur/ui-react/alert-dialog'
import { play } from '../play'

export default function AlertDialogExample() {
  return (
    <AlertDialog.Root {...play('Root')}>
      <AlertDialog.Trigger className="button danger" {...play('Trigger')}>
        Delete project
      </AlertDialog.Trigger>
      <AlertDialog.Portal {...play('Portal')}>
        <AlertDialog.Backdrop className="backdrop" {...play('Backdrop')} />
        <AlertDialog.Popup className="dialog" {...play('Popup')}>
          <AlertDialog.Title className="dialog-title" {...play('Title')}>
            Delete this project?
          </AlertDialog.Title>
          <AlertDialog.Description className="muted" {...play('Description')}>
            All of its files and settings will be removed for everyone.
          </AlertDialog.Description>
          <div className="actions">
            <AlertDialog.Close className="button" {...play('Close')}>
              Cancel
            </AlertDialog.Close>
            <AlertDialog.Close className="button danger" {...play('Close')}>
              Delete
            </AlertDialog.Close>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
