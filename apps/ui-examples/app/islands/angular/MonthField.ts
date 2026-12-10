import { Component } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { MonthField } from '@hamur/ui-angular/month-field'

@Component({
  selector: 'month-field-example',
  imports: [Field, MonthField],
  template: `
    <div hamurFieldRoot name="expiry" class="field">
      <label hamurFieldLabel>Expiry date</label>
      <div
        hamurMonthFieldRoot
        class="date-field"
        locale="en-US"
        today="2026-11-07"
        min="2026-11"
        [autoComplete]="'cc-exp'"
      >
        <div hamurMonthFieldInput class="date-field-input" #input="hamurDateFieldInput">
          @for (segment of input.segments(); track segment.index) {
            @if (segment.editable) {
              <input hamurMonthFieldSegment [segment]="segment" class="date-field-segment" />
            } @else {
              <span hamurMonthFieldSegment [segment]="segment" class="date-field-segment"></span>
            }
          }
        </div>
        <button hamurMonthFieldClear class="date-field-clear">×</button>
      </div>
      <p hamurFieldDescription class="muted">The month and year printed on the card.</p>
    </div>
  `,
})
export default class Example {}
