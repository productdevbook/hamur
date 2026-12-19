import { Component, signal } from '@angular/core'
import { DateTimeField } from '@hamur/ui-angular/date-time-field'
import { Field } from '@hamur/ui-angular/field'

@Component({
  selector: 'date-time-field-24h-seconds-example',
  imports: [Field, DateTimeField],
  template: `
    <div hamurFieldRoot class="field">
      <label hamurFieldLabel>Departure</label>
      <div
        hamurDateTimeFieldRoot
        class="date-field"
        locale="en-GB"
        today="2026-11-07"
        [hourCycle]="24"
        granularity="second"
        (valueChange)="value.set($event.value)"
      >
        <div hamurDateTimeFieldInput class="date-field-input"></div>
        <button hamurDateTimeFieldClear class="date-field-clear">×</button>
      </div>
      <p class="muted">Value: {{ value() ?? 'none' }}</p>
    </div>
  `,
})
export default class Example {
  value = signal<string | null>(null)
}
