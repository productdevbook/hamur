import { createUniqueId } from 'solid-js'
import { Dialog } from '@hamur/ui-solid/dialog'

export default function DialogFocusManagementExample() {
  let initialFocus: HTMLInputElement | undefined
  let finalFocus: HTMLButtonElement | undefined
  const nameId = createUniqueId()
  const feedbackId = createUniqueId()

  return (
    <div class="button-row">
      <Dialog.Root>
        <Dialog.Trigger class="button">Open feedback</Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Backdrop class="backdrop" />
          <Dialog.Popup
            class="dialog"
            initialFocus={() => initialFocus}
            finalFocus={() => finalFocus}
          >
            <div class="dialog-intro">
              <Dialog.Title class="dialog-title">Feedback form</Dialog.Title>
              <Dialog.Description class="muted">
                Your feedback means a lot to us.
              </Dialog.Description>
            </div>
            <div class="dialog-fields">
              <div class="field">
                <label for={nameId}>Full name</label>
                <input id={nameId} placeholder="Enter your name" class="input" />
              </div>
              <div class="field">
                <label for={feedbackId}>Feedback</label>
                <input
                  id={feedbackId}
                  ref={(element) => (initialFocus = element)}
                  required
                  placeholder="Enter your feedback"
                  class="input"
                />
              </div>
            </div>
            <div class="actions">
              <Dialog.Close class="button">Close</Dialog.Close>
            </div>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
      <button ref={(element) => (finalFocus = element)} type="button" class="button">
        Final focus
      </button>
    </div>
  )
}
