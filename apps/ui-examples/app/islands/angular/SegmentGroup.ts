import { Component } from '@angular/core'
import { SegmentGroup } from '@hamur/ui-angular/segment-group'

@Component({
  selector: 'segment-group-example',
  imports: [SegmentGroup],
  template: `
    <div>
      <h3 id="segment-group-view" class="segment-group-heading">View</h3>
      <div
        hamurSegmentGroupRoot
        class="segment-group"
        aria-labelledby="segment-group-view"
        defaultValue="week"
      >
        <span hamurSegmentGroupIndicator class="segment-group-indicator"></span>
        @for (view of views; track view.value) {
          <span hamurSegmentGroupItem class="segment-group-item" [value]="view.value">
            {{ view.label }}
          </span>
        }
      </div>
    </div>
  `,
})
export default class Example {
  views = [
    { value: 'day', label: 'Day' },
    { value: 'week', label: 'Week' },
    { value: 'month', label: 'Month' },
  ]
}
