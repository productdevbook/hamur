import { Component, signal } from '@angular/core'
import type { TimeString } from '@hamur/ui-core'
import { Field } from '@hamur/ui-angular/field'
import { TimePicker } from '@hamur/ui-angular/time-picker'

@Component({
  selector: 'time-picker-columns-example',
  imports: [Field, TimePicker],
  template: `
    <div class="stack">
      <label class="field">
        Locale
        <select class="input" (change)="locale.set($any($event.target).value)">
          <option value="en-GB" [attr.selected]="locale() === 'en-GB' ? '' : null">en-GB (24-hour)</option>
          <option value="en-US" [attr.selected]="locale() === 'en-US' ? '' : null">en-US (12-hour)</option>
        </select>
      </label>
      <div hamurFieldRoot name="reminder" class="field">
        <label hamurFieldLabel>Reminder</label>
        <ng-container
          hamurTimePickerRoot
          [locale]="locale()"
          [step]="300"
          [value]="value()"
          (valueChange)="value.set($event.value)"
        >
          <div hamurTimePickerControl class="date-field date-picker-control">
            <div hamurTimePickerInput class="date-field-input"></div>
            <button hamurTimePickerTrigger class="date-picker-trigger">
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM8 4.5V8l2.5 1.5" />
              </svg>
            </button>
          </div>
          <ng-template hamurTimePickerPortal>
            <div hamurTimePickerPositioner [sideOffset]="8">
              <div hamurTimePickerPopup class="popover time-picker-popup">
                <div hamurTimePickerColumns class="time-picker-columns">
                  @for (type of types; track type) {
                    <div class="time-picker-column-group">
                      <div hamurTimePickerColumnLabel [type]="type" class="time-picker-column-label"></div>
                      <div hamurTimePickerColumn [type]="type" class="time-picker-column">
                        <ng-template hamurTimePickerOptions let-options>
                          @for (option of options; track option.key) {
                            <div hamurTimePickerOption [option]="option" class="time-picker-option">
                              {{ option.label }}
                            </div>
                          }
                        </ng-template>
                      </div>
                    </div>
                  }
                </div>
                <button hamurTimePickerClose class="date-picker-preset date-picker-close">Done</button>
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
  types = ['hour', 'minute', 'dayPeriod'] as const
  locale = signal('en-GB')
  value = signal<TimeString | null>(null)
}
