import * as React from 'react'
import { Toolbar } from '@hamur/ui-react/toolbar'
import { play } from './_play'

export default function ToolbarExample() {
  const [last, setLast] = React.useState('nothing yet')
  return (
    <div className="stack">
      <Toolbar.Root className="toolbar" aria-label="Formatting" {...play('Root')}>
        <Toolbar.Group className="toolbar-group" aria-label="Text style" {...play('Group')}>
          <Toolbar.Button
            className="toolbar-button"
            onClick={() => setLast('Bold')}
            {...play('Button')}
          >
            Bold
          </Toolbar.Button>
          <Toolbar.Button
            className="toolbar-button"
            onClick={() => setLast('Italic')}
            {...play('Button')}
          >
            Italic
          </Toolbar.Button>
        </Toolbar.Group>
        <Toolbar.Separator className="toolbar-separator" {...play('Separator')} />
        <Toolbar.Button
          className="toolbar-button"
          disabled
          onClick={() => setLast('Strike')}
          {...play('Button')}
        >
          Strike
        </Toolbar.Button>
        <Toolbar.Separator className="toolbar-separator" {...play('Separator')} />
        <Toolbar.Input
          className="input toolbar-input"
          aria-label="Font size"
          defaultValue="14"
          {...play('Input')}
        />
        <Toolbar.Link className="toolbar-link" href="#toolbar" {...play('Link')}>
          Edited 51m ago
        </Toolbar.Link>
      </Toolbar.Root>
      <p className="muted">Last pressed: {last}</p>
    </div>
  )
}
