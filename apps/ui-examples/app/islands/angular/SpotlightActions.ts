import { Component, signal } from '@angular/core'
import { Spotlight } from '@hamur/ui-angular/spotlight'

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

@Component({
  selector: 'spotlight-actions-example',
  imports: [Spotlight],
  template: `
    <ng-container hamurSpotlightRoot [items]="commands">
      <div class="stack">
        <div class="row">
          <button hamurSpotlightTrigger class="button">Open actions</button>
        </div>
        <p class="muted">Font size: {{ size() }} px</p>
        <p class="muted">Last command: {{ lastCommand()?.label ?? 'none' }}</p>
      </div>

      <ng-template hamurSpotlightPortal>
        <div hamurSpotlightBackdrop class="backdrop"></div>
        <div hamurSpotlightPopup class="dialog">
          <h2 hamurSpotlightTitle class="dialog-title">Actions</h2>
          <p hamurSpotlightDescription class="muted">
            Increase and Decrease keep the palette open; the other actions close it.
          </p>
          <label class="field">
            <span class="select-label">Search actions</span>
            <input hamurSpotlightInput class="input" placeholder="Type an action" />
          </label>
          <div hamurSpotlightList class="select-list">
            <ng-template hamurSpotlightCollection let-command>
              <div
                hamurSpotlightItem
                [value]="command"
                [closeOnClick]="!command.keepOpen"
                class="select-item plain"
                (click)="run(command)"
              >
                {{ command.label }}
              </div>
            </ng-template>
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
  readonly commands = commands
  readonly size = signal(16)
  readonly lastCommand = signal<Command | null>(null)
  run(command: Command) {
    this.lastCommand.set(command)
    this.size.update((current) => nextSize(current, command))
  }
}
