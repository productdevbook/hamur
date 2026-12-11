import { Component, signal } from '@angular/core'
import { DateTimeField } from '@hamur/ui-angular/date-time-field'
import { Field } from '@hamur/ui-angular/field'

@Component({
  selector: 'date-time-field-example',
  imports: [Field, DateTimeField],
  template: `
    <div hamurFieldRoot class="field">
      <label hamurFieldLabel>Meeting</label>
      <div
        hamurDateTimeFieldRoot
        class="date-field"
        locale="en-US"
        today="2026-11-07"
        (valueChange)="value.set($event.value)"
      >
        <div hamurDateTimeFieldInput class="date-field-input" #input="hamurDateFieldInput">
          @for (segment of input.segments(); track segment.index) {
            @if (segment.editable) {
              <input hamurDateTimeFieldSegment [segment]="segment" class="date-field-segment" />
            } @else {
              <span hamurDateTimeFieldSegment [segment]="segment" class="date-field-segment"></span>
            }
          }
        </div>
        <button hamurDateTimeFieldClear class="date-field-clear">×</button>
      </div>
      <p class="muted">Value: {{ value() ?? 'none' }}</p>
    </div>
  `,
})
export default class Example {
  value = signal<string | null>(null)
}
