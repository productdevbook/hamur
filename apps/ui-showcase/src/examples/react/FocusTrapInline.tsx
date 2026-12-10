import * as React from 'react'
import { FocusTrap } from '@hamur/ui-react/focus-trap'

export default function FocusTrapInlineExample() {
  const [editing, setEditing] = React.useState(false)
  const [address, setAddress] = React.useState('12 Harbour Street, Leith')
  const [draft, setDraft] = React.useState(address)
  return (
    <div className="stack">
      <div className="row focus-trap-summary">
        <span>{address}</span>
        <button
          className="button"
          type="button"
          onClick={() => {
            setDraft(address)
            setEditing(true)
          }}
        >
          Edit address
        </button>
      </div>
      <FocusTrap
        className="focus-trap-region"
        modal={false}
        active={editing}
        onActiveChange={setEditing}
        hidden={!editing}
      >
        <form
          className="stack"
          onSubmit={(event) => {
            event.preventDefault()
            setAddress(draft)
            setEditing(false)
          }}
        >
          <label className="field">
            <span className="select-label">Address</span>
            <input
              className="input"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
            />
          </label>
          <div className="actions">
            <button className="button" type="button" onClick={() => setEditing(false)}>
              Cancel
            </button>
            <button className="button" type="submit">
              Save
            </button>
          </div>
        </form>
      </FocusTrap>
      <p className="muted">
        While editing, Tab wraps inside the form; the rest of the page still takes a click.
      </p>
    </div>
  )
}
