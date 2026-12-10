import { Component } from '@angular/core'
import {
  YearRangePicker,
  YearRangePickerCalendar,
  YearRangePickerClear,
  YearRangePickerControl,
  YearRangePickerInput,
  YearRangePickerPopup,
  YearRangePickerPortal,
  YearRangePickerPositioner,
  YearRangePickerSeparator,
  YearRangePickerTrigger,
} from '@hamur/ui/angular/year-range-picker/year-range-picker'

@Component({
  selector: 'ui-year-range-picker-demo',
  imports: [
    YearRangePicker,
    YearRangePickerCalendar,
    YearRangePickerClear,
    YearRangePickerControl,
    YearRangePickerInput,
    YearRangePickerPopup,
    YearRangePickerPortal,
    YearRangePickerPositioner,
    YearRangePickerSeparator,
    YearRangePickerTrigger,
  ],
  template: `
    <ng-container uiYearRangePicker today="2026-11-07" locale="en-US">
      <div uiYearRangePickerControl aria-label="Seasons">
        <div uiYearRangePickerInput type="start"></div>
        <span uiYearRangePickerSeparator></span>
        <div uiYearRangePickerInput type="end"></div>
        <button uiYearRangePickerClear></button>
        <button uiYearRangePickerTrigger></button>
      </div>
      <ng-template uiYearRangePickerPortal>
        <div uiYearRangePickerPositioner>
          <div uiYearRangePickerPopup>
            <div uiYearRangePickerCalendar></div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {}
