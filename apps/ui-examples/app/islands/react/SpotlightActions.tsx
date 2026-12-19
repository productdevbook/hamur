import * as React from 'react'
import { Spotlight } from '@hamur/ui-react/spotlight'
import { play } from './_play'

interface Command {
  id: string
  label: string
  keepOpen?: boolean
}

const commands: Command[] = [
  { id: 'larger', label: 'Increase font size', keepOpen: true },
  { id: 'smaller', label: 'Decrease font size', keepOpen: true },
  { id: 'reset', label: 'Reset font size' },
  { id: 'copy', label: 'Copy link' },
]

const nextSize = (size: number, command: Command) => {
  if (command.id === 'larger') return Math.min(24, size + 2)
  if (command.id === 'smaller') return Math.max(12, size - 2)
  if (command.id === 'reset') return 16
  return size
}

export default function SpotlightActionsExample() {
  const [size, setSize] = React.useState(16)
  const [lastCommand, setLastCommand] = React.useState<Command | null>(null)

  return (
    <Spotlight.Root items={commands} {...play('Root')}>
      <div className="stack">
        <div className="row">
          <Spotlight.Trigger className="button" {...play('Trigger')}>
            Open actions
          </Spotlight.Trigger>
        </div>
        <p className="muted">Font size: {size} px</p>
        <p className="muted">Last command: {lastCommand ? lastCommand.label : 'none'}</p>
      </div>

      <Spotlight.Portal {...play('Portal')}>
        <Spotlight.Backdrop className="backdrop" {...play('Backdrop')} />
        <Spotlight.Popup className="dialog" {...play('Popup')}>
          <Spotlight.Title className="dialog-title" {...play('Title')}>
            Actions
          </Spotlight.Title>
          <Spotlight.Description className="muted" {...play('Description')}>
            Increase and Decrease keep the palette open; the other actions close it.
          </Spotlight.Description>
          <label className="field">
            <span className="select-label">Search actions</span>
            <Spotlight.Input className="input" placeholder="Type an action" {...play('Input')} />
          </label>
          <Spotlight.List className="select-list" {...play('List')}>
            <Spotlight.Collection {...play('Collection')}>
              {(command: Command) => (
                <Spotlight.Item
                  key={command.id}
                  value={command}
                  closeOnClick={!command.keepOpen}
                  className="select-item plain"
                  onClick={() => {
                    setLastCommand(command)
                    setSize((current) => nextSize(current, command))
                  }}
                  {...play('Item')}
                >
                  {command.label}
                </Spotlight.Item>
              )}
            </Spotlight.Collection>
          </Spotlight.List>
          <div className="actions">
            <Spotlight.Close className="button" {...play('Close')}>
              Close
            </Spotlight.Close>
          </div>
        </Spotlight.Popup>
      </Spotlight.Portal>
    </Spotlight.Root>
  )
}
