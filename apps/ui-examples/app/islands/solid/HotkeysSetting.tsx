import { Show, createEffect, createSignal } from 'solid-js'
import { isValidHotkey, registerHotkey } from '@hamur/ui-solid/hotkeys'

export default function HotkeysSettingExample() {
  const [enabled, setEnabled] = createSignal(true)
  const [hotkey, setHotkey] = createSignal('?')
  const [open, setOpen] = createSignal(false)
  const valid = () => isValidHotkey(hotkey())

  createEffect(
    () => [enabled(), valid(), hotkey()] as const,
    ([on, ok, value]) => {
      if (!on || !ok) return undefined
      return registerHotkey(value, () => setOpen((current) => !current))
    },
  )

  return (
    <div class="stack">
      <label class="row">
        <input
          type="checkbox"
          checked={enabled()}
          onChange={(event) => setEnabled(event.currentTarget.checked)}
        />
        Single-character shortcuts
      </label>
      <div class="field">
        <label for="hotkeys-help-key">Help shortcut</label>
        <input
          id="hotkeys-help-key"
          class="input"
          value={hotkey()}
          onInput={(event) => setHotkey(event.currentTarget.value)}
        />
        <Show when={!valid()}>
          <span class="error">Not a valid hotkey</span>
        </Show>
      </div>
      <p class="muted">Help is {open() ? 'open' : 'closed'}</p>
    </div>
  )
}
