import { Component } from '@angular/core'
import { SegmentGroup } from '@hamur/ui-angular/segment-group'

@Component({
  selector: 'segment-group-disabled-example',
  imports: [SegmentGroup],
  template: `
    <div class="stack">
      <div hamurSegmentGroupRoot class="segment-group" aria-label="Billing" defaultValue="monthly">
        <span hamurSegmentGroupIndicator class="segment-group-indicator"></span>
        <span hamurSegmentGroupItem class="segment-group-item" value="monthly">Monthly</span>
        <span hamurSegmentGroupItem class="segment-group-item" value="yearly">Yearly</span>
        <span hamurSegmentGroupItem class="segment-group-item" value="lifetime" disabled>
          Lifetime
        </span>
      </div>
      <p class="muted">Lifetime is sold out.</p>
    </div>
  `,
})
export default class Example {}
