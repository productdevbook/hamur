import { Dialog } from '@hamur/ui-react/dialog'

export default function DialogNestedExample() {
  return (
    <Dialog.Root>
      <Dialog.Trigger className="button">View notifications</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="backdrop" />
        <Dialog.Popup className="dialog dialog-stacked">
          <div className="dialog-intro">
            <Dialog.Title className="dialog-title">Notifications</Dialog.Title>
            <Dialog.Description className="muted">
              You are all caught up. Good job!
            </Dialog.Description>
          </div>
          <div className="actions start">
            <Dialog.Root>
              <Dialog.Trigger className="button">Customize</Dialog.Trigger>
              <Dialog.Portal>
                <Dialog.Popup className="dialog dialog-stacked">
                  <div className="dialog-intro">
                    <Dialog.Title className="dialog-title">Customize notifications</Dialog.Title>
                    <Dialog.Description className="muted">
                      Review your settings here.
                    </Dialog.Description>
                  </div>
                  <div className="actions">
                    <Dialog.Close className="button">Close</Dialog.Close>
                  </div>
                </Dialog.Popup>
              </Dialog.Portal>
            </Dialog.Root>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
