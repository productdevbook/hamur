import { Component } from '@angular/core'
import {
  DatePicker,
  DatePickerCalendar,
  DatePickerClear,
  DatePickerControl,
  DatePickerInput,
  DatePickerPopup,
  DatePickerPortal,
  DatePickerPositioner,
  DatePickerTrigger,
} from '@hamur/ui/angular/date-picker/date-picker'

@Component({
  selector: 'ui-date-picker-demo',
  imports: [
    DatePicker,
    DatePickerCalendar,
    DatePickerClear,
    DatePickerControl,
    DatePickerInput,
    DatePickerPopup,
    DatePickerPortal,
    DatePickerPositioner,
    DatePickerTrigger,
  ],
  template: `
    <ng-container uiDatePicker [views]="['day', 'month', 'year']">
      <div uiDatePickerControl aria-label="Date of birth" class="w-[212px]">
        <div uiDatePickerInput></div>
        <button uiDatePickerClear></button>
        <button uiDatePickerTrigger></button>
      </div>
      <ng-template uiDatePickerPortal>
        <div uiDatePickerPositioner>
          <div uiDatePickerPopup>
            <div uiDatePickerCalendar></div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {}
