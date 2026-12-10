import { Dialog } from '@hamur/ui-react/dialog'
import { play } from './_play'

export default function DialogExample() {
  return (
    <Dialog.Root {...play('Root')}>
      <Dialog.Trigger className="button" {...play('Trigger')}>
        Open dialog
      </Dialog.Trigger>
      <Dialog.Portal {...play('Portal')}>
        <Dialog.Backdrop className="backdrop" {...play('Backdrop')} />
        <Dialog.Popup className="dialog" {...play('Popup')}>
          <Dialog.Title className="dialog-title" {...play('Title')}>
            Discard draft?
          </Dialog.Title>
          <Dialog.Description className="muted" {...play('Description')}>
            Your changes will be lost. This cannot be undone.
          </Dialog.Description>
          <div className="actions">
            <Dialog.Close className="button" {...play('Close')}>
              Keep editing
            </Dialog.Close>
            <Dialog.Close className="button danger" {...play('Close')}>
              Discard
            </Dialog.Close>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
