import { Component } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { TimeField } from '@hamur/ui-angular/time-field'

@Component({
  selector: 'time-field-example',
  imports: [Field, TimeField],
  template: `
    <div hamurFieldRoot class="field">
      <label hamurFieldLabel>Start time</label>
      <div hamurTimeFieldRoot class="date-field" locale="en-US" today="2026-11-07" [hourCycle]="12">
        <div hamurTimeFieldInput class="date-field-input" #input="hamurDateFieldInput">
          @for (segment of input.segments(); track segment.index) {
            @if (segment.editable) {
              <input hamurTimeFieldSegment [segment]="segment" class="date-field-segment" />
            } @else {
              <span hamurTimeFieldSegment [segment]="segment" class="date-field-segment"></span>
            }
          }
        </div>
        <button hamurTimeFieldClear class="date-field-clear">×</button>
      </div>
    </div>
  `,
})
export default class Example {}
