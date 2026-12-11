import { Component, signal } from '@angular/core'
import { getHotkeyKeys } from '@hamur/ui-angular/hotkeys'
import { Spotlight } from '@hamur/ui-angular/spotlight'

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

@Component({
  selector: 'spotlight-example',
  imports: [Spotlight],
  template: `
    <ng-container
      hamurSpotlightRoot
      [items]="commands"
      hotkey="Mod+K"
      (valueChange)="query.set($event.value)"
    >
      <div class="stack">
        <div class="row">
          <button hamurSpotlightTrigger class="button">
            Open command palette <kbd aria-hidden="true">{{ shortcut }}</kbd>
          </button>
        </div>
        <p class="muted">Last command: {{ lastCommand()?.label ?? 'none' }}</p>
      </div>

      <ng-template hamurSpotlightPortal>
        <div hamurSpotlightBackdrop class="backdrop"></div>
        <div hamurSpotlightPopup class="dialog">
          <h2 hamurSpotlightTitle class="dialog-title">Command palette</h2>
          <p hamurSpotlightDescription class="muted">
            Type to filter. Up and Down move through the commands, Enter runs one, Escape closes.
          </p>
          <label class="field">
            <span class="select-label">Search commands</span>
            <input hamurSpotlightInput class="input" placeholder="Type a command" />
          </label>
          <div hamurSpotlightEmpty>
            <div class="combobox-empty">No commands match "{{ query() }}".</div>
          </div>
          <div hamurSpotlightList class="select-list">
            <ng-template hamurSpotlightCollection let-group>
              <div hamurSpotlightGroup [items]="group.items" class="select-group">
                <div hamurSpotlightGroupLabel class="select-group-label">{{ group.value }}</div>
                <ng-template hamurSpotlightCollection let-command>
                  <div
                    hamurSpotlightItem
                    [value]="command"
                    class="select-item plain"
                    (click)="lastCommand.set(command)"
                  >
                    {{ command.label }}
                  </div>
                </ng-template>
              </div>
            </ng-template>
          </div>
          <div hamurSpotlightStatus #status="hamurSpotlightStatus">
            <div class="combobox-status">{{ statusText(status.state().count) }}</div>
          </div>
          <div class="actions">
            <button hamurSpotlightClose class="button">Close</button>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {
  readonly shortcut = shortcut
  readonly commands = commands
  readonly query = signal('')
  readonly lastCommand = signal<Command | null>(null)
  readonly statusText = (count: number) => (count === 1 ? '1 result' : `${count} results`)
}
