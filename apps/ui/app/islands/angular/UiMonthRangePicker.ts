import { Component } from '@angular/core'
import {
  MonthRangePicker,
  MonthRangePickerCalendar,
  MonthRangePickerClear,
  MonthRangePickerControl,
  MonthRangePickerInput,
  MonthRangePickerPopup,
  MonthRangePickerPortal,
  MonthRangePickerPositioner,
  MonthRangePickerSeparator,
  MonthRangePickerTrigger,
} from '@hamur/ui/angular/month-range-picker/month-range-picker'

@Component({
  selector: 'ui-month-range-picker-demo',
  imports: [
    MonthRangePicker,
    MonthRangePickerCalendar,
    MonthRangePickerClear,
    MonthRangePickerControl,
    MonthRangePickerInput,
    MonthRangePickerPopup,
    MonthRangePickerPortal,
    MonthRangePickerPositioner,
    MonthRangePickerSeparator,
    MonthRangePickerTrigger,
  ],
  template: `
    <ng-container uiMonthRangePicker today="2026-11-07" locale="en-US">
      <div uiMonthRangePickerControl aria-label="Reporting period">
        <div uiMonthRangePickerInput type="start"></div>
        <span uiMonthRangePickerSeparator></span>
        <div uiMonthRangePickerInput type="end"></div>
        <button uiMonthRangePickerClear></button>
        <button uiMonthRangePickerTrigger></button>
      </div>
      <ng-template uiMonthRangePickerPortal>
        <div uiMonthRangePickerPositioner>
          <div uiMonthRangePickerPopup>
            <div uiMonthRangePickerCalendar></div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {}
