import { Component } from '@angular/core'
import {
  YearPicker,
  YearPickerCalendar,
  YearPickerClear,
  YearPickerControl,
  YearPickerInput,
  YearPickerPopup,
  YearPickerPortal,
  YearPickerPositioner,
  YearPickerTrigger,
} from '@hamur/ui/angular/year-picker/year-picker'

@Component({
  selector: 'ui-year-picker-demo',
  imports: [
    YearPicker,
    YearPickerCalendar,
    YearPickerClear,
    YearPickerControl,
    YearPickerInput,
    YearPickerPopup,
    YearPickerPortal,
    YearPickerPositioner,
    YearPickerTrigger,
  ],
  template: `
    <ng-container uiYearPicker today="2026-11-07" locale="en-US">
      <div uiYearPickerControl aria-label="Graduation year">
        <div uiYearPickerInput></div>
        <button uiYearPickerClear></button>
        <button uiYearPickerTrigger></button>
      </div>
      <ng-template uiYearPickerPortal>
        <div uiYearPickerPositioner>
          <div uiYearPickerPopup>
            <div uiYearPickerCalendar></div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {}
