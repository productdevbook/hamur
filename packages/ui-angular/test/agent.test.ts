import { Component } from '@angular/core'
import { defineAgentSuite, LONG_LABEL } from '../../../tests/ui/src/agent'
import type { AgentCallbacks } from '../../../tests/ui/src/agent'
import { Field } from '../src/field'
import { Popover } from '../src/popover'
import { Switch } from '../src/switch'
import { flush, render } from './helpers'

const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve)))

let callbacks: AgentCallbacks

@Component({
  selector: 'agent-page',
  imports: [Field, Popover, Switch],
  template: `
    <div hamurFieldRoot>
      <label hamurFieldLabel>Email updates</label>
      <span
        hamurSwitchRoot
        (checkedChange)="callbacks.onCheckedChange($event.checked, $event.details)"
      ></span>
    </div>
    <span hamurSwitchRoot aria-label="Locked" disabled></span>
    <div data-agent-secret="">
      <span hamurSwitchRoot aria-label="Two-factor" defaultChecked></span>
    </div>
    <div data-agent-hidden="">
      <span hamurSwitchRoot aria-label="Internal flag"></span>
    </div>
    <div data-agent-confirm="Deletes every message">
      <span hamurSwitchRoot aria-label="Purge inbox"></span>
    </div>
    <div data-agent-hiden="">
      <span hamurSwitchRoot aria-label="Misspelled"></span>
    </div>
    <span hamurSwitchRoot aria-label="Twin"></span>
    <span hamurSwitchRoot aria-label="Twin"></span>
    <span hamurSwitchRoot [attr.aria-label]="long"></span>
    <ng-container
      hamurPopoverRoot
      (openChange)="callbacks.onOpenChange($event.open, $event.details)"
    >
      <button hamurPopoverTrigger>Settings</button>
      <ng-template hamurPopoverPortal>
        <div hamurPopoverPositioner>
          <div hamurPopoverPopup aria-label="Settings panel">
            <span hamurSwitchRoot aria-label="Dark mode"></span>
            <button hamurPopoverClose>Close</button>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
class AgentPage {
  readonly callbacks = callbacks
  readonly long = LONG_LABEL
}

defineAgentSuite('Angular', {
  async mount(next) {
    callbacks = next
    const { container } = await render(AgentPage)
    await frame()
    // The test helpers destroy the application after each test.
    return { container, unmount: () => {} }
  },
  async flush() {
    await flush()
    await frame()
  },
})
