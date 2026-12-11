import { Component } from '@angular/core'
import {
  SegmentGroup,
  SegmentGroupIndicator,
  SegmentGroupItem,
} from '@hamur/ui/angular/segment-group/segment-group'

@Component({
  selector: 'ui-segment-group-demo',
  imports: [SegmentGroup, SegmentGroupIndicator, SegmentGroupItem],
  template: `
    <div uiSegmentGroup aria-label="View" defaultValue="week">
      <span uiSegmentGroupIndicator></span>
      @for (view of views; track view) {
        <span uiSegmentGroupItem [value]="view.toLowerCase()">{{ view }}</span>
      }
    </div>
  `,
})
export default class Example {
  readonly views = ['Day', 'Week', 'Month']
}
