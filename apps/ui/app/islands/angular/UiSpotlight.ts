import { Component } from '@angular/core'
import {
  Spotlight,
  SpotlightBackdrop,
  SpotlightClose,
  SpotlightCollection,
  SpotlightDescription,
  SpotlightEmpty,
  SpotlightInput,
  SpotlightItem,
  SpotlightList,
  SpotlightPopup,
  SpotlightPortal,
  SpotlightTitle,
  SpotlightTrigger,
  SpotlightViewport,
} from '@hamur/ui/angular/spotlight/spotlight'

interface Command {
  label: string
  shortcut?: string
}

const commands: Command[] = [
  { label: 'Go to Dashboard', shortcut: 'G D' },
  { label: 'Go to Projects', shortcut: 'G P' },
  { label: 'Go to Settings', shortcut: 'G S' },
  { label: 'Create project', shortcut: 'C' },
  { label: 'Invite teammate' },
  { label: 'Toggle theme' },
]

@Component({
  selector: 'ui-spotlight-demo',
  imports: [
    Spotlight,
    SpotlightBackdrop,
    SpotlightClose,
    SpotlightCollection,
    SpotlightDescription,
    SpotlightEmpty,
    SpotlightInput,
    SpotlightItem,
    SpotlightList,
    SpotlightPopup,
    SpotlightPortal,
    SpotlightTitle,
    SpotlightTrigger,
    SpotlightViewport,
  ],
  template: `
    <ng-container uiSpotlight [items]="commands" hotkey="Mod+K">
      <button uiSpotlightTrigger>
        Search commands
        <kbd class="ms-2 rounded border px-1.5 text-xs text-muted-foreground">Ctrl K</kbd>
      </button>
      <ng-template uiSpotlightPortal>
        <div uiSpotlightBackdrop></div>
        <div uiSpotlightViewport>
          <div uiSpotlightPopup>
            <h2 uiSpotlightTitle>Command palette</h2>
            <p uiSpotlightDescription>Type to filter, then press Enter to run a command.</p>
            <input uiSpotlightInput aria-label="Search commands" placeholder="Type a command" />
            <div uiSpotlightEmpty>No commands found.</div>
            <div uiSpotlightList>
              <ng-template uiSpotlightCollection let-command>
                <div uiSpotlightItem [value]="command">
                  {{ command.label }}
                  @if (command.shortcut) {
                    <span class="ms-auto text-xs tracking-widest text-muted-foreground">{{
                      command.shortcut
                    }}</span>
                  }
                </div>
              </ng-template>
            </div>
            <button uiSpotlightClose></button>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {
  readonly commands = commands
}
