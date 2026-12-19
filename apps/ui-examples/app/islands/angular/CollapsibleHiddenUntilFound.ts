import { Component, signal } from '@angular/core'
import {
  CollapsiblePanel,
  CollapsibleRoot,
  CollapsibleTrigger,
} from '@hamur/ui-angular/collapsible'

@Component({
  selector: 'collapsible-hidden-until-found-example',
  imports: [CollapsibleRoot, CollapsibleTrigger, CollapsiblePanel],
  template: `
    <div class="stack">
      <div hamurCollapsibleRoot class="collapsible" (openChange)="open.set($event.open)">
        <button hamurCollapsibleTrigger class="button">Billing details</button>
        <div hamurCollapsiblePanel class="collapsible-panel" [hiddenUntilFound]="true">
          <p class="collapsible-note">
            Invoices are issued on the first of each month and are due within 14 days. Pay by card
            or bank transfer.
          </p>
        </div>
      </div>
      <p class="muted">
        Panel is {{ open() ? 'open' : 'closed' }}. Search the page for “bank transfer” and it opens.
      </p>
    </div>
  `,
})
export default class Example {
  open = signal(false)
}
