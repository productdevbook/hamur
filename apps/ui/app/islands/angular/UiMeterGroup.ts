import { Component } from '@angular/core'
import {
  MeterGroup,
  MeterGroupIndicator,
  MeterGroupItem,
  MeterGroupItemLabel,
  MeterGroupItemValue,
  MeterGroupLabel,
  MeterGroupTrack,
  MeterGroupValue,
} from '@hamur/ui/angular/meter-group/meter-group'

@Component({
  selector: 'ui-meter-group-demo',
  imports: [
    MeterGroup,
    MeterGroupIndicator,
    MeterGroupItem,
    MeterGroupItemLabel,
    MeterGroupItemValue,
    MeterGroupLabel,
    MeterGroupTrack,
    MeterGroupValue,
  ],
  template: `
    <div uiMeterGroup [value]="[20, 35, 12]" class="w-72">
      <span uiMeterGroupLabel>Storage Used</span>
      <span uiMeterGroupValue></span>
      <div uiMeterGroupTrack>
        @for (name of kinds; track name; let index = $index) {
          <div uiMeterGroupIndicator [index]="index"></div>
        }
      </div>
      @for (name of kinds; track name; let index = $index) {
        <div uiMeterGroupItem [index]="index">
          <span uiMeterGroupItemLabel>{{ name }}</span>
          <span uiMeterGroupItemValue></span>
        </div>
      }
    </div>
  `,
})
export default class Example {
  kinds = ['Apps', 'Photos', 'System']
}
