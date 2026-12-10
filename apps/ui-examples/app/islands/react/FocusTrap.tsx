import * as React from 'react'
import { FocusTrap } from '@hamur/ui-react/focus-trap'
import { play } from './_play'

export default function FocusTrapExample() {
  const [open, setOpen] = React.useState(false)
  return (
    <div className="stack">
      <button className="button" type="button" onClick={() => setOpen(true)}>
        Open panel
      </button>
      {open ? (
        <React.Fragment>
          <div className="backdrop" />
          <FocusTrap
            className="focus-trap-panel"
            role="group"
            aria-label="Quick note"
            {...play('FocusTrap', {
              onActiveChange: (active: boolean) => {
                if (!active) setOpen(false)
              },
            })}
          >
            <h2 className="dialog-title">Quick note</h2>
            <p className="muted">Tab stays in this panel and the page behind it is inert.</p>
            <label className="field">
              <span className="select-label">Title</span>
              <input className="input" />
            </label>
            <div className="actions">
              <button className="button" type="button" onClick={() => setOpen(false)}>
                Cancel
              </button>
              <button className="button" type="button" onClick={() => setOpen(false)}>
                Save
              </button>
            </div>
          </FocusTrap>
        </React.Fragment>
      ) : null}
    </div>
  )
}
