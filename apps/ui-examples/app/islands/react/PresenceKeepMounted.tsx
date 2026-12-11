import * as React from 'react'
import { Presence } from '@hamur/ui-react/presence'
import { play } from './_play'

export default function PresenceKeepMountedExample() {
  const [present, setPresent] = React.useState(false)
  const [status, setStatus] = React.useState('No change yet')
  return (
    <div className="stack">
      <div className="actions">
        <button className="button" type="button" onClick={() => setPresent((value) => !value)}>
          {present ? 'Hide panel' : 'Show panel'}
        </button>
      </div>
      <Presence
        className="presence-panel"
        present={present}
        keepMounted
        {...play('Presence', {
          onPresentChangeComplete: (next: boolean) =>
            setStatus(next ? 'Shown, animation finished' : 'Hidden, animation finished'),
        })}
      >
        <p>Your changes are saved as a draft.</p>
      </Presence>
      <p className="muted">{status}</p>
    </div>
  )
}
