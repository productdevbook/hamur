import { createSignal } from 'solid-js'
import { FocusTrap } from '@hamur/ui-solid/focus-trap'

export default function FocusTrapInlineExample() {
  const [editing, setEditing] = createSignal(false)
  const [address, setAddress] = createSignal('12 Harbour Street, Leith')
  const [draft, setDraft] = createSignal('')
  return (
    <div class="stack">
      <div class="row focus-trap-summary">
        <span>{address()}</span>
        <button
          class="button"
          type="button"
          onClick={() => {
            setDraft(address())
            setEditing(true)
          }}
        >
          Edit address
        </button>
      </div>
      <FocusTrap
        class="focus-trap-region"
        modal={false}
        active={editing()}
        onActiveChange={(active: boolean) => setEditing(active)}
        hidden={!editing()}
      >
        <form
          class="stack"
          onSubmit={(event) => {
            event.preventDefault()
            setAddress(draft())
            setEditing(false)
          }}
        >
          <label class="field">
            <span class="select-label">Address</span>
            <input
              class="input"
              value={draft()}
              onInput={(event) => setDraft(event.currentTarget.value)}
            />
          </label>
          <div class="actions">
            <button class="button" type="button" onClick={() => setEditing(false)}>
              Cancel
            </button>
            <button class="button" type="submit">
              Save
            </button>
          </div>
        </form>
      </FocusTrap>
      <p class="muted">
        While editing, Tab wraps inside the form; the rest of the page still takes a click.
      </p>
    </div>
  )
}
