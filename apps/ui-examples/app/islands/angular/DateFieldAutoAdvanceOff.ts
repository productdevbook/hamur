import { Component } from '@angular/core'
import { DateField } from '@hamur/ui-angular/date-field'
import { Field } from '@hamur/ui-angular/field'

@Component({
  selector: 'date-field-auto-advance-off-example',
  imports: [Field, DateField],
  template: `
    <div hamurFieldRoot class="field">
      <label hamurFieldLabel>Start date</label>
      <div
        hamurDateFieldRoot
        class="date-field"
        locale="en-US"
        today="2026-11-07"
        [autoAdvance]="false"
      >
        <div hamurDateFieldInput class="date-field-input"></div>
      </div>
      <p hamurFieldDescription class="muted">
        Focus stays on a part when it is full. Press Tab or the right arrow to move on.
      </p>
    </div>
  `,
})
export default class Example {}
