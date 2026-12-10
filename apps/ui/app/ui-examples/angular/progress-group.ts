import { Component } from '@angular/core'
import {
  ProgressGroup,
  ProgressGroupIndicator,
  ProgressGroupItem,
  ProgressGroupItemLabel,
  ProgressGroupItemValue,
  ProgressGroupLabel,
  ProgressGroupTrack,
  ProgressGroupValue,
} from '@/components/ui/progress-group/progress-group'

@Component({
  selector: 'ui-progress-group-demo',
  imports: [
    ProgressGroup,
    ProgressGroupIndicator,
    ProgressGroupItem,
    ProgressGroupItemLabel,
    ProgressGroupItemValue,
    ProgressGroupLabel,
    ProgressGroupTrack,
    ProgressGroupValue,
  ],
  template: `
    <div uiProgressGroup [value]="[40, 20, 0]" class="w-72">
      <span uiProgressGroupLabel>Uploading</span>
      <span uiProgressGroupValue></span>
      <div uiProgressGroupTrack>
        @for (name of stages; track name; let index = $index) {
          <div uiProgressGroupIndicator [index]="index"></div>
        }
      </div>
      @for (name of stages; track name; let index = $index) {
        <div uiProgressGroupItem [index]="index">
          <span uiProgressGroupItemLabel>{{ name }}</span>
          <span uiProgressGroupItemValue></span>
        </div>
      }
    </div>
  `,
})
export class Example {
  stages = ['Upload', 'Process', 'Publish']
}
