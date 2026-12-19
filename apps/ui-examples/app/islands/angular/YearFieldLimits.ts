import { Component } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { YearField } from '@hamur/ui-angular/year-field'

@Component({
  selector: 'year-field-limits-example',
  imports: [Field, YearField],
  template: `
    <div hamurFieldRoot class="field" validationMode="onChange">
      <label hamurFieldLabel>Founding year</label>
      <div
        hamurYearFieldRoot
        class="date-field"
        locale="en-US"
        today="2026-11-07"
        min="1990"
        max="2026"
      >
        <div hamurYearFieldInput class="date-field-input"></div>
        <button hamurYearFieldClear class="date-field-clear">×</button>
      </div>
      <p hamurFieldDescription class="muted">From 1990 to 2026.</p>
      <div hamurFieldError class="error"></div>
    </div>
  `,
})
export default class Example {}
