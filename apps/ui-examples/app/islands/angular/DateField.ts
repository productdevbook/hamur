import { Component } from '@angular/core'
import { DateField } from '@hamur/ui-angular/date-field'
import { Field } from '@hamur/ui-angular/field'

@Component({
  selector: 'date-field-example',
  imports: [Field, DateField],
  template: `
    <div hamurFieldRoot class="field">
      <label hamurFieldLabel>Due date</label>
      <div hamurDateFieldRoot class="date-field" locale="en-US" today="2026-11-07">
        <div hamurDateFieldInput class="date-field-input" #input="hamurDateFieldInput">
          @for (segment of input.segments(); track segment.index) {
            @if (segment.editable) {
              <input hamurDateFieldSegment [segment]="segment" class="date-field-segment" />
            } @else {
              <span hamurDateFieldSegment [segment]="segment" class="date-field-segment"></span>
            }
          }
        </div>
        <button hamurDateFieldClear class="date-field-clear">×</button>
      </div>
    </div>
  `,
})
export default class Example {}
