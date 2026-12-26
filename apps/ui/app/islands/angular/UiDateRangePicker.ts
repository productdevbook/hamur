import { Component } from '@angular/core'
import {
  DateRangePicker,
  DateRangePickerCalendar,
  DateRangePickerClear,
  DateRangePickerControl,
  DateRangePickerInput,
  DateRangePickerPopup,
  DateRangePickerPortal,
  DateRangePickerPositioner,
  DateRangePickerSeparator,
  DateRangePickerTrigger,
} from '@hamur/ui/angular/date-range-picker/date-range-picker'

@Component({
  selector: 'ui-date-range-picker-demo',
  imports: [
    DateRangePicker,
    DateRangePickerCalendar,
    DateRangePickerClear,
    DateRangePickerControl,
    DateRangePickerInput,
    DateRangePickerPopup,
    DateRangePickerPortal,
    DateRangePickerPositioner,
    DateRangePickerSeparator,
    DateRangePickerTrigger,
  ],
  template: `
    <ng-container uiDateRangePicker [views]="['day', 'month', 'year']" [visibleMonths]="2">
      <div uiDateRangePickerControl aria-label="Date range">
        <div uiDateRangePickerInput type="start"></div>
        <span uiDateRangePickerSeparator></span>
        <div uiDateRangePickerInput type="end"></div>
        <button uiDateRangePickerClear></button>
        <button uiDateRangePickerTrigger></button>
      </div>
      <ng-template uiDateRangePickerPortal>
        <div uiDateRangePickerPositioner>
          <div uiDateRangePickerPopup>
            <div uiDateRangePickerCalendar></div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {}
