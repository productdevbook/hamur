import { Component } from '@angular/core'
import { DateField } from '@hamur/ui-angular/date-field'
import { Field } from '@hamur/ui-angular/field'

@Component({
  selector: 'date-field-birthday-example',
  imports: [Field, DateField],
  template: `
    <div hamurFieldRoot class="field">
      <label hamurFieldLabel>Birthday</label>
      <!-- autoComplete="bday" puts bday-month, bday-day and bday-year on the segments (WCAG 1.3.5). -->
      <div
        hamurDateFieldRoot
        class="date-field"
        locale="en-US"
        today="2026-11-07"
        autoComplete="bday"
      >
        <div hamurDateFieldInput class="date-field-input"></div>
      </div>
    </div>
  `,
})
export default class Example {}
