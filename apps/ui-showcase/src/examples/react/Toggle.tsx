import * as React from 'react'
import { Toggle } from '@hamur/ui-react/toggle'
import { play } from '../play'

export default function ToggleExample() {
  const [pressed, setPressed] = React.useState(false)
  return (
    <div className="stack">
      <div className="row">
        <Toggle
          className="toggle"
          aria-label="Bold"
          {...play('Toggle', { onPressedChange: setPressed })}
        >
          Bold
        </Toggle>
        <Toggle className="toggle" aria-label="Italic" disabled {...play('Toggle')}>
          Italic
        </Toggle>
      </div>
      <p className="muted">Bold is {pressed ? 'on' : 'off'}</p>
    </div>
  )
}
