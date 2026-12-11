import { Component } from '@angular/core'
import { SegmentGroup } from '@hamur/ui-angular/segment-group'

@Component({
  selector: 'segment-group-vertical-example',
  imports: [SegmentGroup],
  template: `
    <div
      hamurSegmentGroupRoot
      class="segment-group"
      aria-label="Row density"
      orientation="vertical"
      defaultValue="comfortable"
    >
      <span hamurSegmentGroupIndicator class="segment-group-indicator"></span>
      @for (density of densities; track density.value) {
        <span hamurSegmentGroupItem class="segment-group-item" [value]="density.value">
          {{ density.label }}
        </span>
      }
    </div>
  `,
})
export default class Example {
  densities = [
    { value: 'compact', label: 'Compact' },
    { value: 'comfortable', label: 'Comfortable' },
    { value: 'spacious', label: 'Spacious' },
  ]
}
