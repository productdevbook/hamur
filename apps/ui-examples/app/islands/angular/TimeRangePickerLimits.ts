import { Component, signal } from '@angular/core'
import type { TimeRange } from '@hamur/ui-core'
import { Field } from '@hamur/ui-angular/field'
import { TimeRangePicker } from '@hamur/ui-angular/time-range-picker'

@Component({
  selector: 'time-range-picker-limits-example',
  imports: [Field, TimeRangePicker],
  template: `
    <div class="stack">
      <div hamurFieldRoot name="hours" class="field">
        <label hamurFieldLabel>Opening hours</label>
        <ng-container
          hamurTimeRangePickerRoot
          locale="en-US"
          min="09:00"
          max="17:00"
          [value]="hours()"
          (valueChange)="hours.set($event.value)"
        >
          <div hamurTimeRangePickerControl class="date-field date-picker-control">
            <div
              hamurTimeRangePickerInput
              type="start"
              class="date-field-input date-range-picker-input"
            >
              <div hamurDateFieldInput></div>
            </div>
            <span hamurTimeRangePickerSeparator class="date-range-picker-separator">–</span>
            <div
              hamurTimeRangePickerInput
              type="end"
              class="date-field-input date-range-picker-input"
            >
              <div hamurDateFieldInput></div>
            </div>
            <button hamurTimeRangePickerClear class="date-field-clear">×</button>
            <button hamurTimePickerTrigger class="date-picker-trigger">
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM8 4.5V8l2.5 1.5" />
              </svg>
            </button>
          </div>
          <ng-template hamurTimePickerPortal>
            <div hamurTimePickerPositioner [sideOffset]="8">
              <div hamurTimePickerPopup class="popover time-picker-popup">
                <div hamurTimePickerList class="time-picker-list" [step]="1800">
                  <ng-template hamurTimePickerOptions let-options>
                    @for (option of options; track option.key) {
                      <div hamurTimePickerOption [option]="option" class="time-picker-option">
                        {{ option.label }}
                      </div>
                    }
                  </ng-template>
                </div>
              </div>
            </div>
          </ng-template>
        </ng-container>
      </div>
      <p class="muted">Hours: {{ hours() ? hours()!.start + ' to ' + hours()!.end : 'none' }}</p>
    </div>
  `,
})
export default class Example {
  hours = signal<TimeRange | null>(null)
}
