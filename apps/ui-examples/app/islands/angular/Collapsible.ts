import { Component, signal } from '@angular/core'
import { CollapsiblePanel, CollapsibleRoot, CollapsibleTrigger } from '@hamur/ui-angular/collapsible'

@Component({
  selector: 'collapsible-example',
  imports: [CollapsibleRoot, CollapsibleTrigger, CollapsiblePanel],
  template: `
    <div class="stack">
      <div hamurCollapsibleRoot class="collapsible" (openChange)="open.set($event.open)">
        <button hamurCollapsibleTrigger class="button">Recovery keys</button>
        <div hamurCollapsiblePanel class="collapsible-panel">
          <ul class="keys">
            <li>alien-bean-pasta</li>
            <li>wasp-eagle-engine</li>
            <li>ping-pong-table</li>
          </ul>
        </div>
      </div>
      <p class="muted">Panel is {{ open() ? 'open' : 'closed' }}</p>
    </div>
  `,
})
export default class Example {
  open = signal(false)
}
