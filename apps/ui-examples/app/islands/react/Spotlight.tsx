import * as React from 'react'
import { Autocomplete } from '@hamur/ui-react/autocomplete'
import { getHotkeyKeys } from '@hamur/ui-react/hotkeys'
import { Spotlight } from '@hamur/ui-react/spotlight'
import { play } from './_play'

interface Command {
  id: string
  label: string
}

interface CommandGroup {
  value: string
  items: Command[]
}

const commands: CommandGroup[] = [
  {
    value: 'Navigation',
    items: [
      { id: 'go-dashboard', label: 'Go to Dashboard' },
      { id: 'go-projects', label: 'Go to Projects' },
      { id: 'go-settings', label: 'Go to Settings' },
    ],
  },
  {
    value: 'Actions',
    items: [
      { id: 'create-project', label: 'Create project' },
      { id: 'invite', label: 'Invite teammate' },
      { id: 'toggle-theme', label: 'Toggle theme' },
      { id: 'copy-link', label: 'Copy link' },
    ],
  },
]

const glyphs: Record<string, string> = { Meta: '⌘', Control: 'Ctrl' }
const keys = getHotkeyKeys('Mod+K')[0]
const shortcut = keys.map((key) => glyphs[key] ?? key).join(keys.includes('Meta') ? '' : '+')

export default function SpotlightExample() {
  const [query, setQuery] = React.useState('')
  const [lastCommand, setLastCommand] = React.useState<Command | null>(null)
  const { contains } = Autocomplete.useFilter({ sensitivity: 'base' })
  const results = commands.reduce(
    (total, group) => total + group.items.filter((c) => contains(c.label, query.trim())).length,
    0,
  )

  return (
    <Spotlight.Root
      items={commands}
      hotkey="Mod+K"
      value={query}
      onValueChange={(next) => setQuery(next)}
      {...play('Root')}
    >
      <div className="stack">
        <div className="row">
          <Spotlight.Trigger className="button" {...play('Trigger')}>
            Open command palette <kbd aria-hidden="true">{shortcut}</kbd>
          </Spotlight.Trigger>
        </div>
        <p className="muted">Last command: {lastCommand ? lastCommand.label : 'none'}</p>
      </div>

      <Spotlight.Portal {...play('Portal')}>
        <Spotlight.Backdrop className="backdrop" {...play('Backdrop')} />
        <Spotlight.Popup className="dialog" {...play('Popup')}>
          <Spotlight.Title className="dialog-title" {...play('Title')}>
            Command palette
          </Spotlight.Title>
          <Spotlight.Description className="muted" {...play('Description')}>
            Type to filter. Up and Down move through the commands, Enter runs one, Escape closes.
          </Spotlight.Description>
          <label className="field">
            <span className="select-label">Search commands</span>
            <Spotlight.Input className="input" placeholder="Type a command" {...play('Input')} />
          </label>
          <Spotlight.Empty {...play('Empty')}>
            <div className="combobox-empty">No commands match "{query}".</div>
          </Spotlight.Empty>
          <Spotlight.List className="select-list" {...play('List')}>
            <Spotlight.Collection {...play('Collection')}>
              {(group: CommandGroup) => (
                <Spotlight.Group
                  key={group.value}
                  items={group.items}
                  className="select-group"
                  {...play('Group')}
                >
                  <Spotlight.GroupLabel className="select-group-label" {...play('GroupLabel')}>
                    {group.value}
                  </Spotlight.GroupLabel>
                  <Spotlight.Collection {...play('Collection')}>
                    {(command: Command) => (
                      <Spotlight.Item
                        key={command.id}
                        value={command}
                        className="select-item plain"
                        onClick={() => setLastCommand(command)}
                        {...play('Item')}
                      >
                        {command.label}
                      </Spotlight.Item>
                    )}
                  </Spotlight.Collection>
                </Spotlight.Group>
              )}
            </Spotlight.Collection>
          </Spotlight.List>
          <Spotlight.Status {...play('Status')}>
            <div className="combobox-status">
              {results === 1 ? '1 result' : `${results} results`}
            </div>
          </Spotlight.Status>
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
