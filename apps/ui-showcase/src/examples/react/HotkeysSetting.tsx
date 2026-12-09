import * as React from 'react'
import { isValidHotkey, registerHotkey } from '@hamur/ui-react/hotkeys'

export default function HotkeysSettingExample() {
  const [enabled, setEnabled] = React.useState(true)
  const [hotkey, setHotkey] = React.useState('?')
  const [open, setOpen] = React.useState(false)
  const valid = isValidHotkey(hotkey)

  React.useEffect(() => {
    if (!enabled || !valid) return undefined
    return registerHotkey(hotkey, () => setOpen((value) => !value))
  }, [enabled, valid, hotkey])

  return (
    <div className="stack">
      <label className="row">
        <input
          type="checkbox"
          checked={enabled}
          onChange={(event) => setEnabled(event.target.checked)}
        />
        Single-character shortcuts
      </label>
      <div className="field">
        <label htmlFor="hotkeys-help-key">Help shortcut</label>
        <input
          id="hotkeys-help-key"
          className="input"
          value={hotkey}
          onChange={(event) => setHotkey(event.target.value)}
        />
        {valid ? null : <span className="error">Not a valid hotkey</span>}
      </div>
      <p className="muted">Help is {open ? 'open' : 'closed'}</p>
    </div>
  )
}
