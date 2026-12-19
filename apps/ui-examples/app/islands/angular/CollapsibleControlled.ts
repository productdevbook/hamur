import { Component, signal } from '@angular/core'
import {
  CollapsiblePanel,
  CollapsibleRoot,
  CollapsibleTrigger,
} from '@hamur/ui-angular/collapsible'

@Component({
  selector: 'collapsible-controlled-example',
  imports: [CollapsibleRoot, CollapsibleTrigger, CollapsiblePanel],
  template: `
    <div class="stack">
      <div
        hamurCollapsibleRoot
        class="collapsible"
        [open]="open()"
        (openChange)="open.set($event.open)"
      >
        <button hamurCollapsibleTrigger class="button">Delivery notes</button>
        <div hamurCollapsiblePanel class="collapsible-panel">
          <p class="collapsible-note">
            Leave the parcel with the neighbour at number 12 if nobody answers.
          </p>
          <button type="button" class="button" (click)="open.set(false)">Done</button>
        </div>
      </div>
      <div class="row">
        <button type="button" class="button" (click)="open.set(true)">Open</button>
        <button type="button" class="button" (click)="open.set(false)">Close</button>
      </div>
      <p class="muted">Panel is {{ open() ? 'open' : 'closed' }}</p>
    </div>
  `,
})
export default class Example {
  open = signal(false)
}
