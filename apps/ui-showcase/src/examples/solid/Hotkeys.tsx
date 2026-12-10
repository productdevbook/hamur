import { createSignal, onSettled } from 'solid-js'
import { getHotkeyKeys, registerHotkey } from '@hamur/ui-solid/hotkeys'

const glyphs: Record<string, string> = { Meta: '⌘', Control: 'Ctrl' }
const keys = getHotkeyKeys('Mod+S')[0]
const shortcut = keys.map((key) => glyphs[key] ?? key).join(keys.includes('Meta') ? '' : '+')

export default function HotkeysExample() {
  const [count, setCount] = createSignal(0)
  let button: HTMLButtonElement | undefined

  const save = () => setCount((value) => value + 1)

  onSettled(() => registerHotkey('Mod+S', save, { control: button }))

  return (
    <div class="stack">
      <div class="row">
        <button
          ref={(element: HTMLButtonElement) => (button = element)}
          class="button"
          type="button"
          onClick={save}
        >
          Save <kbd aria-hidden="true">{shortcut}</kbd>
        </button>
      </div>
      <p class="muted">Saved {count()} times</p>
    </div>
  )
}
