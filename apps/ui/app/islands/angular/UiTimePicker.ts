import { Component } from '@angular/core'
import {
  TimePicker,
  TimePickerClear,
  TimePickerControl,
  TimePickerInput,
  TimePickerList,
  TimePickerPopup,
  TimePickerPortal,
  TimePickerPositioner,
  TimePickerTrigger,
} from '@hamur/ui/angular/time-picker/time-picker'

@Component({
  selector: 'ui-time-picker-demo',
  imports: [
    TimePicker,
    TimePickerClear,
    TimePickerControl,
    TimePickerInput,
    TimePickerList,
    TimePickerPopup,
    TimePickerPortal,
    TimePickerPositioner,
    TimePickerTrigger,
  ],
  template: `
    <ng-container uiTimePicker defaultValue="09:30" min="07:00" max="20:00">
      <div uiTimePickerControl aria-label="Start time">
        <div uiTimePickerInput></div>
        <button uiTimePickerClear></button>
        <button uiTimePickerTrigger></button>
      </div>
      <ng-template uiTimePickerPortal>
        <div uiTimePickerPositioner>
          <div uiTimePickerPopup>
            <div uiTimePickerList [step]="900"></div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {}
