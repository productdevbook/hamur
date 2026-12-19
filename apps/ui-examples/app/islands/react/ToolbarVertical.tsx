import * as React from 'react'
import { Toolbar } from '@hamur/ui-react/toolbar'
import { play } from './_play'

const TOOLS = ['Select', 'Pen', 'Eraser']
const ZOOM = ['Zoom in', 'Zoom out']

export default function ToolbarVerticalExample() {
  const [last, setLast] = React.useState('nothing yet')
  return (
    <div className="stack">
      <Toolbar.Root
        className="toolbar toolbar-vertical"
        aria-label="Drawing tools"
        orientation="vertical"
        {...play('Root')}
      >
        <Toolbar.Group className="toolbar-group" aria-label="Tools" {...play('Group')}>
          {TOOLS.map((name) => (
            <Toolbar.Button
              key={name}
              className="toolbar-button"
              onClick={() => setLast(name)}
              {...play('Button')}
            >
              {name}
            </Toolbar.Button>
          ))}
        </Toolbar.Group>
        <Toolbar.Separator className="toolbar-separator" {...play('Separator')} />
        {ZOOM.map((name) => (
          <Toolbar.Button
            key={name}
            className="toolbar-button"
            onClick={() => setLast(name)}
            {...play('Button')}
          >
            {name}
          </Toolbar.Button>
        ))}
      </Toolbar.Root>
      <p className="muted">Last pressed: {last}</p>
    </div>
  )
}
