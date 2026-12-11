import { Component } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { YearField } from '@hamur/ui-angular/year-field'

@Component({
  selector: 'year-field-example',
  imports: [Field, YearField],
  template: `
    <div hamurFieldRoot name="born" class="field">
      <label hamurFieldLabel>Birth year</label>
      <div
        hamurYearFieldRoot
        class="date-field"
        locale="en-US"
        today="2026-11-07"
        max="2026"
        [autoComplete]="'bday'"
      >
        <div hamurYearFieldInput class="date-field-input" #input="hamurDateFieldInput">
          @for (segment of input.segments(); track segment.index) {
            @if (segment.editable) {
              <input hamurYearFieldSegment [segment]="segment" class="date-field-segment" />
            } @else {
              <span hamurYearFieldSegment [segment]="segment" class="date-field-segment"></span>
            }
          }
        </div>
        <button hamurYearFieldClear class="date-field-clear">×</button>
      </div>
    </div>
  `,
})
export default class Example {}
