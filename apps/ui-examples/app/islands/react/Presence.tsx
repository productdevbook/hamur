import * as React from 'react'
import { Presence } from '@hamur/ui-react/presence'
import { play } from './_play'

export default function PresenceExample() {
  const [present, setPresent] = React.useState(false)
  return (
    <div className="stack">
      <div className="actions">
        <button
          className="button"
          type="button"
          aria-expanded={present}
          onClick={() => setPresent((value) => !value)}
        >
          {present ? 'Hide panel' : 'Show panel'}
        </button>
      </div>
      <Presence className="presence-panel" present={present} {...play('Presence')}>
        <p>Your changes are saved as a draft.</p>
      </Presence>
    </div>
  )
}
