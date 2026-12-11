import * as React from 'react'
import { getHotkeyKeys, registerHotkey } from '@hamur/ui-react/hotkeys'

const glyphs: Record<string, string> = { Meta: '⌘', Control: 'Ctrl' }
const keys = getHotkeyKeys('Mod+S')[0]
const shortcut = keys.map((key) => glyphs[key] ?? key).join(keys.includes('Meta') ? '' : '+')

export default function HotkeysExample() {
  const button = React.useRef<HTMLButtonElement>(null)
  const [count, setCount] = React.useState(0)

  React.useEffect(
    () =>
      registerHotkey('Mod+S', () => setCount((value) => value + 1), {
        control: button.current ?? undefined,
      }),
    [],
  )

  return (
    <div className="stack">
      <div className="row">
        <button
          ref={button}
          className="button"
          type="button"
          onClick={() => setCount((value) => value + 1)}
        >
          Save <kbd aria-hidden="true">{shortcut}</kbd>
        </button>
      </div>
      <p className="muted">Saved {count} times</p>
    </div>
  )
}
