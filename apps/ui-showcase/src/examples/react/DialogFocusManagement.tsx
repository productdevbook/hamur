import * as React from 'react'
import { Dialog } from '@hamur/ui-react/dialog'

export default function DialogFocusManagementExample() {
  const initialFocusRef = React.useRef<HTMLInputElement | null>(null)
  const finalFocusRef = React.useRef<HTMLButtonElement | null>(null)
  const nameId = React.useId()
  const feedbackId = React.useId()

  return (
    <div className="button-row">
      <Dialog.Root>
        <Dialog.Trigger className="button">Open feedback</Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Backdrop className="backdrop" />
          <Dialog.Popup
            className="dialog"
            initialFocus={initialFocusRef}
            finalFocus={finalFocusRef}
          >
            <div className="dialog-intro">
              <Dialog.Title className="dialog-title">Feedback form</Dialog.Title>
              <Dialog.Description className="muted">
                Your feedback means a lot to us.
              </Dialog.Description>
            </div>
            <div className="dialog-fields">
              <div className="field">
                <label htmlFor={nameId}>Full name</label>
                <input id={nameId} placeholder="Enter your name" className="input" />
              </div>
              <div className="field">
                <label htmlFor={feedbackId}>Feedback</label>
                <input
                  id={feedbackId}
                  ref={initialFocusRef}
                  required
                  placeholder="Enter your feedback"
                  className="input"
                />
              </div>
            </div>
            <div className="actions">
              <Dialog.Close className="button">Close</Dialog.Close>
            </div>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
      <button ref={finalFocusRef} type="button" className="button">
        Final focus
      </button>
    </div>
  )
}
