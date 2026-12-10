import { createSignal, Show } from 'solid-js'
import { FocusTrap } from '@hamur/ui-solid/focus-trap'

export default function FocusTrapNestedExample() {
  const [open, setOpen] = createSignal(false)
  const [confirming, setConfirming] = createSignal(false)
  return (
    <div class="stack">
      <button
        class="button"
        type="button"
        onClick={() => {
          setConfirming(false)
          setOpen(true)
        }}
      >
        Open settings
      </button>
      <Show when={open()}>
        <FocusTrap
          class="focus-trap-region"
          role="group"
          aria-label="Settings"
          onActiveChange={(active: boolean) => {
            if (!active) setOpen(false)
          }}
        >
          <h2 class="dialog-title">Settings</h2>
          <label class="row">
            <input type="checkbox" checked />
            Email me a weekly summary
          </label>
          <div class="actions">
            <button class="button" type="button" onClick={() => setConfirming(true)}>
              Reset all
            </button>
            <button class="button" type="button" onClick={() => setOpen(false)}>
              Close
            </button>
          </div>
          <Show when={confirming()}>
            <FocusTrap
              class="focus-trap-region"
              role="group"
              aria-label="Reset all settings?"
              onActiveChange={(active: boolean) => {
                if (!active) setConfirming(false)
              }}
            >
              <p class="muted">Reset all settings? Escape closes this panel first.</p>
              <div class="actions">
                <button class="button" type="button" onClick={() => setConfirming(false)}>
                  Keep
                </button>
                <button class="button danger" type="button" onClick={() => setConfirming(false)}>
                  Reset
                </button>
              </div>
            </FocusTrap>
          </Show>
        </FocusTrap>
      </Show>
    </div>
  )
}
