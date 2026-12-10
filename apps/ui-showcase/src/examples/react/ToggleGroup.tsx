import * as React from 'react'
import { Toggle } from '@hamur/ui-react/toggle'
import { ToggleGroup } from '@hamur/ui-react/toggle-group'
import { play } from '../play'

export default function ToggleGroupExample() {
  const [align, setAlign] = React.useState<string[]>(['left'])
  const [styles, setStyles] = React.useState<string[]>([])
  return (
    <div className="stack">
      <ToggleGroup
        className="toggle-group"
        value={align}
        aria-label="Alignment"
        {...play('ToggleGroup', { onValueChange: setAlign })}
      >
        <Toggle className="toggle" value="left">
          Left
        </Toggle>
        <Toggle className="toggle" value="center">
          Center
        </Toggle>
        <Toggle className="toggle" value="right">
          Right
        </Toggle>
      </ToggleGroup>
      <ToggleGroup
        className="toggle-group"
        multiple
        aria-label="Text style"
        {...play('ToggleGroup', { onValueChange: setStyles })}
      >
        <Toggle className="toggle" value="bold">
          Bold
        </Toggle>
        <Toggle className="toggle" value="italic">
          Italic
        </Toggle>
        <Toggle className="toggle" value="underline" disabled>
          Underline
        </Toggle>
      </ToggleGroup>
      <p className="muted">
        Align: {align.join(', ') || 'none'}. Styles: {styles.join(', ') || 'none'}
      </p>
    </div>
  )
}
