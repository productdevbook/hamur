import { createSignal, Show } from 'solid-js'
import { FocusTrap } from '@hamur/ui-solid/focus-trap'
import { play } from './_play'

export default function FocusTrapExample() {
  const [open, setOpen] = createSignal(false)
  return (
    <div class="stack">
      <button class="button" type="button" onClick={() => setOpen(true)}>
        Open panel
      </button>
      <Show when={open()}>
        <div class="backdrop" />
        <FocusTrap
          class="focus-trap-panel"
          role="group"
          aria-label="Quick note"
          {...play('FocusTrap', {
            onActiveChange: (active: boolean) => {
              if (!active) setOpen(false)
            },
          })}
        >
          <h2 class="dialog-title">Quick note</h2>
          <p class="muted">Tab stays in this panel and the page behind it is inert.</p>
          <label class="field">
            <span class="select-label">Title</span>
            <input class="input" />
          </label>
          <div class="actions">
            <button class="button" type="button" onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button class="button" type="button" onClick={() => setOpen(false)}>
              Save
            </button>
          </div>
        </FocusTrap>
      </Show>
    </div>
  )
}
