import * as React from 'react'
import { Dialog } from '@hamur/ui-react/dialog'

const demoDialog = Dialog.createHandle()

export default function DialogDetachedTriggersSimpleExample() {
  return (
    <React.Fragment>
      <Dialog.Trigger className="button" handle={demoDialog}>
        View notifications
      </Dialog.Trigger>

      <Dialog.Root handle={demoDialog}>
        <Dialog.Portal>
          <Dialog.Backdrop className="backdrop" />
          <Dialog.Popup className="dialog">
            <div className="dialog-intro">
              <Dialog.Title className="dialog-title">Notifications</Dialog.Title>
              <Dialog.Description className="muted">
                You are all caught up. Good job!
              </Dialog.Description>
            </div>
            <div className="actions">
              <Dialog.Close className="button">Close</Dialog.Close>
            </div>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </React.Fragment>
  )
}
