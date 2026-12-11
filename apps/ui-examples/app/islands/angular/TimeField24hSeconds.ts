import { Component, signal } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { TimeField } from '@hamur/ui-angular/time-field'

@Component({
  selector: 'time-field-24h-seconds-example',
  imports: [Field, TimeField],
  template: `
    <div hamurFieldRoot class="field">
      <label hamurFieldLabel>Lap time</label>
      <div
        hamurTimeFieldRoot
        class="date-field"
        locale="en-US"
        today="2026-11-07"
        [hourCycle]="24"
        granularity="second"
        (valueChange)="value.set($event.value)"
      >
        <div hamurTimeFieldInput class="date-field-input"></div>
      </div>
      <p class="muted">Value: {{ value() ?? 'none' }}</p>
    </div>
  `,
})
export default class Example {
  value = signal<string | null>(null)
}
