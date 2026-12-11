import { createSignal } from 'solid-js'
import { getHotkeyKeys } from '@hamur/ui-solid/hotkeys'
import { Spotlight } from '@hamur/ui-solid/spotlight'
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
  const [query, setQuery] = createSignal('')
  const [lastCommand, setLastCommand] = createSignal<Command | null>(null)

  return (
    <Spotlight.Root
      items={commands}
      hotkey="Mod+K"
      value={query()}
      onValueChange={(next: string) => setQuery(next)}
      {...play('Root')}
    >
      <div class="stack">
        <div class="row">
          <Spotlight.Trigger class="button" {...play('Trigger')}>
            Open command palette <kbd aria-hidden="true">{shortcut}</kbd>
          </Spotlight.Trigger>
        </div>
        <p class="muted">Last command: {lastCommand() ? lastCommand()!.label : 'none'}</p>
      </div>

      <Spotlight.Portal {...play('Portal')}>
        <Spotlight.Backdrop class="backdrop" {...play('Backdrop')} />
        <Spotlight.Popup class="dialog" {...play('Popup')}>
          <Spotlight.Title class="dialog-title" {...play('Title')}>
            Command palette
          </Spotlight.Title>
          <Spotlight.Description class="muted" {...play('Description')}>
            Type to filter. Up and Down move through the commands, Enter runs one, Escape closes.
          </Spotlight.Description>
          <label class="field">
            <span class="select-label">Search commands</span>
            <Spotlight.Input class="input" placeholder="Type a command" {...play('Input')} />
          </label>
          <Spotlight.Empty {...play('Empty')}>
            <div class="combobox-empty">No commands match "{query()}".</div>
          </Spotlight.Empty>
          <Spotlight.List class="select-list" {...play('List')}>
            <Spotlight.Collection {...play('Collection')}>
              {(group: CommandGroup) => (
                <Spotlight.Group items={group.items} class="select-group" {...play('Group')}>
                  <Spotlight.GroupLabel class="select-group-label" {...play('GroupLabel')}>
                    {group.value}
                  </Spotlight.GroupLabel>
                  <Spotlight.Collection {...play('Collection')}>
                    {(command: Command) => (
                      <Spotlight.Item
                        value={command}
                        class="select-item plain"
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
            {(state: { count: number }) => (
              <div class="combobox-status">
                {state.count === 1 ? '1 result' : `${state.count} results`}
              </div>
            )}
          </Spotlight.Status>
          <div class="actions">
            <Spotlight.Close class="button" {...play('Close')}>
              Close
            </Spotlight.Close>
          </div>
        </Spotlight.Popup>
      </Spotlight.Portal>
    </Spotlight.Root>
  )
}
