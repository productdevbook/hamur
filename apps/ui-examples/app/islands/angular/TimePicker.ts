import { Component, signal } from '@angular/core'
import type { TimeString } from '@hamur/ui-core'
import { Field } from '@hamur/ui-angular/field'
import { TimePicker } from '@hamur/ui-angular/time-picker'

@Component({
  selector: 'time-picker-example',
  imports: [Field, TimePicker],
  template: `
    <div class="stack">
      <div hamurFieldRoot name="start" class="field">
        <label hamurFieldLabel>Start time</label>
        <ng-container
          hamurTimePickerRoot
          locale="en-US"
          min="07:00"
          max="20:00"
          [value]="value()"
          (valueChange)="value.set($event.value)"
        >
          <div hamurTimePickerControl class="date-field date-picker-control">
            <div hamurTimePickerInput class="date-field-input"></div>
            <button hamurTimePickerClear class="date-field-clear">×</button>
            <button hamurTimePickerTrigger class="date-picker-trigger">
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM8 4.5V8l2.5 1.5" />
              </svg>
            </button>
          </div>
          <ng-template hamurTimePickerPortal>
            <div hamurTimePickerPositioner [sideOffset]="8">
              <div hamurTimePickerPopup class="popover time-picker-popup">
                <div hamurTimePickerList class="time-picker-list" [step]="900">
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
      <p class="muted">Value: {{ value() ?? 'none' }}</p>
    </div>
  `,
})
export default class Example {
  value = signal<TimeString | null>('09:30')
}
