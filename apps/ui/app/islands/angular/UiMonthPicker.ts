import { Component } from '@angular/core'
import {
  MonthPicker,
  MonthPickerCalendar,
  MonthPickerClear,
  MonthPickerControl,
  MonthPickerInput,
  MonthPickerPopup,
  MonthPickerPortal,
  MonthPickerPositioner,
  MonthPickerTrigger,
} from '@hamur/ui/angular/month-picker/month-picker'

@Component({
  selector: 'ui-month-picker-demo',
  imports: [
    MonthPicker,
    MonthPickerCalendar,
    MonthPickerClear,
    MonthPickerControl,
    MonthPickerInput,
    MonthPickerPopup,
    MonthPickerPortal,
    MonthPickerPositioner,
    MonthPickerTrigger,
  ],
  template: `
    <ng-container uiMonthPicker today="2026-11-07" locale="en-US">
      <div uiMonthPickerControl aria-label="Billing month">
        <div uiMonthPickerInput></div>
        <button uiMonthPickerClear></button>
        <button uiMonthPickerTrigger></button>
      </div>
      <ng-template uiMonthPickerPortal>
        <div uiMonthPickerPositioner>
          <div uiMonthPickerPopup>
            <div uiMonthPickerCalendar></div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {}
