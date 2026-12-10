import * as React from 'react'
import { FocusTrap } from '@hamur/ui-react/focus-trap'

export default function FocusTrapNestedExample() {
  const [open, setOpen] = React.useState(false)
  const [confirming, setConfirming] = React.useState(false)
  return (
    <div className="stack">
      <button
        className="button"
        type="button"
        onClick={() => {
          setConfirming(false)
          setOpen(true)
        }}
      >
        Open settings
      </button>
      {open ? (
        <FocusTrap
          className="focus-trap-region"
          role="group"
          aria-label="Settings"
          onActiveChange={(active) => {
            if (!active) setOpen(false)
          }}
        >
          <h2 className="dialog-title">Settings</h2>
          <label className="row">
            <input type="checkbox" defaultChecked />
            Email me a weekly summary
          </label>
          <div className="actions">
            <button className="button" type="button" onClick={() => setConfirming(true)}>
              Reset all
            </button>
            <button className="button" type="button" onClick={() => setOpen(false)}>
              Close
            </button>
          </div>
          {confirming ? (
            <FocusTrap
              className="focus-trap-region"
              role="group"
              aria-label="Reset all settings?"
              onActiveChange={(active) => {
                if (!active) setConfirming(false)
              }}
            >
              <p className="muted">Reset all settings? Escape closes this panel first.</p>
              <div className="actions">
                <button className="button" type="button" onClick={() => setConfirming(false)}>
                  Keep
                </button>
                <button
                  className="button danger"
                  type="button"
                  onClick={() => setConfirming(false)}
                >
                  Reset
                </button>
              </div>
            </FocusTrap>
          ) : null}
        </FocusTrap>
      ) : null}
    </div>
  )
}
