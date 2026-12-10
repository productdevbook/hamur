import { Dialog } from '@hamur/ui-solid/dialog'

export default function DialogNestedExample() {
  return (
    <Dialog.Root>
      <Dialog.Trigger class="button">View notifications</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop class="backdrop" />
        <Dialog.Popup class="dialog dialog-stacked">
          <div class="dialog-intro">
            <Dialog.Title class="dialog-title">Notifications</Dialog.Title>
            <Dialog.Description class="muted">You are all caught up. Good job!</Dialog.Description>
          </div>
          <div class="actions start">
            <Dialog.Root>
              <Dialog.Trigger class="button">Customize</Dialog.Trigger>
              <Dialog.Portal>
                <Dialog.Popup class="dialog dialog-stacked">
                  <div class="dialog-intro">
                    <Dialog.Title class="dialog-title">Customize notifications</Dialog.Title>
                    <Dialog.Description class="muted">
                      Review your settings here.
                    </Dialog.Description>
                  </div>
                  <div class="actions">
                    <Dialog.Close class="button">Close</Dialog.Close>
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
