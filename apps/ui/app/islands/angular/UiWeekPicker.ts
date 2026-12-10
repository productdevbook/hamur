import { Component } from '@angular/core'
import { Field, FieldLabel } from '@hamur/ui/angular/field/field'
import {
  WeekPicker,
  WeekPickerCalendar,
  WeekPickerPopup,
  WeekPickerPortal,
  WeekPickerPositioner,
  WeekPickerTrigger,
} from '@hamur/ui/angular/week-picker/week-picker'

@Component({
  selector: 'ui-week-picker-demo',
  imports: [
    Field,
    FieldLabel,
    WeekPicker,
    WeekPickerCalendar,
    WeekPickerPopup,
    WeekPickerPortal,
    WeekPickerPositioner,
    WeekPickerTrigger,
  ],
  template: `
    <div uiField class="w-64">
      <label uiFieldLabel>Reporting week</label>
      <ng-container uiWeekPicker locale="en-US" today="2026-11-11" defaultValue="2026-11-11">
        <button uiWeekPickerTrigger></button>
        <ng-template uiWeekPickerPortal>
          <div uiWeekPickerPositioner>
            <div uiWeekPickerPopup>
              <div uiWeekPickerCalendar></div>
            </div>
          </div>
        </ng-template>
      </ng-container>
    </div>
  `,
})
export default class Example {}
