import { Component } from '@angular/core'
import {
  WheelPicker,
  WheelPickerColumn,
  WheelPickerColumnLabel,
  WheelPickerIndicator,
  WheelPickerItem,
} from '@hamur/ui/angular/wheel-picker/wheel-picker'

@Component({
  selector: 'ui-wheel-picker-demo',
  imports: [
    WheelPicker,
    WheelPickerColumn,
    WheelPickerColumnLabel,
    WheelPickerIndicator,
    WheelPickerItem,
  ],
  template: `
    <div uiWheelPicker aria-label="Start time" class="w-56 max-w-full">
      <div class="flex">
        <div uiWheelPickerColumnLabel>Hour</div>
        <div uiWheelPickerColumnLabel>Minute</div>
      </div>
      <div class="relative flex">
        <div uiWheelPickerIndicator></div>
        <div uiWheelPickerColumn renderBeforeHydration [items]="hours" defaultValue="10">
          @for (item of hours; track item) {
            <div uiWheelPickerItem [value]="item">{{ item }}</div>
          }
        </div>
        <div uiWheelPickerColumn renderBeforeHydration [items]="minutes" defaultValue="30">
          @for (item of minutes; track item) {
            <div uiWheelPickerItem [value]="item">{{ item }}</div>
          }
        </div>
      </div>
    </div>
  `,
})
export default class Example {
  readonly hours = ['07', '08', '09', '10', '11', '12', '13']
  readonly minutes = ['00', '10', '20', '30', '40', '50']
}
