import * as React from 'react'
import { Toggle } from '@hamur/ui-react/toggle'
import { play } from './_play'

export default function ToggleControlledExample() {
  const [muted, setMuted] = React.useState(false)
  return (
    <div className="stack">
      <div className="row">
        <Toggle
          className="toggle"
          pressed={muted}
          {...play('Toggle', { onPressedChange: setMuted })}
        >
          Mute
        </Toggle>
        <button className="button" type="button" onClick={() => setMuted(false)}>
          Unmute
        </button>
      </div>
      <p className="muted">Notifications are {muted ? 'muted' : 'on'}</p>
    </div>
  )
}
