import { Component } from '@angular/core'
import { DateField } from '@hamur/ui-angular/date-field'
import { Field } from '@hamur/ui-angular/field'

@Component({
  selector: 'date-field-limits-example',
  imports: [Field, DateField],
  template: `
    <div hamurFieldRoot class="field" validationMode="onChange">
      <label hamurFieldLabel>Appointment</label>
      <div
        hamurDateFieldRoot
        class="date-field"
        locale="en-US"
        today="2026-11-07"
        min="2026-11-03"
        max="2026-12-18"
      >
        <div hamurDateFieldInput class="date-field-input"></div>
      </div>
      <p hamurFieldDescription class="muted">From November 3 to December 18, 2026.</p>
      <div hamurFieldError class="error" match="rangeUnderflow">
        The first free day is November 3.
      </div>
      <div hamurFieldError class="error" match="rangeOverflow">
        The last free day is December 18.
      </div>
    </div>
  `,
})
export default class Example {}
