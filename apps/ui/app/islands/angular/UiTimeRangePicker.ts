import { Component } from '@angular/core'
import {
  TimeRangePicker,
  TimeRangePickerClear,
  TimeRangePickerControl,
  TimeRangePickerInput,
  TimeRangePickerList,
  TimeRangePickerPopup,
  TimeRangePickerPortal,
  TimeRangePickerPositioner,
  TimeRangePickerSeparator,
  TimeRangePickerTrigger,
} from '@hamur/ui/angular/time-range-picker/time-range-picker'

@Component({
  selector: 'ui-time-range-picker-demo',
  imports: [
    TimeRangePicker,
    TimeRangePickerClear,
    TimeRangePickerControl,
    TimeRangePickerInput,
    TimeRangePickerList,
    TimeRangePickerPopup,
    TimeRangePickerPortal,
    TimeRangePickerPositioner,
    TimeRangePickerSeparator,
    TimeRangePickerTrigger,
  ],
  template: `
    <ng-container uiTimeRangePicker [defaultValue]="shift">
      <div uiTimeRangePickerControl aria-label="Shift hours">
        <div uiTimeRangePickerInput type="start"></div>
        <span uiTimeRangePickerSeparator></span>
        <div uiTimeRangePickerInput type="end"></div>
        <button uiTimeRangePickerClear></button>
        <button uiTimeRangePickerTrigger></button>
      </div>
      <ng-template uiTimeRangePickerPortal>
        <div uiTimeRangePickerPositioner>
          <div uiTimeRangePickerPopup>
            <div uiTimeRangePickerList [step]="1800"></div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {
  readonly shift = { start: '09:00', end: '17:30' }
}
