import { Dialog } from '@hamur/ui-solid/dialog'
import { play } from './_play'

export default function DialogExample() {
  return (
    <Dialog.Root {...play('Root')}>
      <Dialog.Trigger class="button" {...play('Trigger')}>
        Open dialog
      </Dialog.Trigger>
      <Dialog.Portal {...play('Portal')}>
        <Dialog.Backdrop class="backdrop" {...play('Backdrop')} />
        <Dialog.Popup class="dialog" {...play('Popup')}>
          <Dialog.Title class="dialog-title" {...play('Title')}>
            Discard draft?
          </Dialog.Title>
          <Dialog.Description class="muted" {...play('Description')}>
            Your changes will be lost. This cannot be undone.
          </Dialog.Description>
          <div class="actions">
            <Dialog.Close class="button" {...play('Close')}>
              Keep editing
            </Dialog.Close>
            <Dialog.Close class="button danger" {...play('Close')}>
              Discard
            </Dialog.Close>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
