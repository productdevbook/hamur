import { Component } from '@angular/core'
import { DurationField } from '@hamur/ui-angular/duration-field'
import { Field } from '@hamur/ui-angular/field'

@Component({
  selector: 'duration-field-example',
  imports: [Field, DurationField],
  template: `
    <div hamurFieldRoot class="field">
      <label hamurFieldLabel>Session length</label>
      <div hamurDurationFieldRoot class="duration-box" defaultValue="PT1H30M">
        <div hamurDurationFieldInput class="duration-box-input" #input="hamurDateFieldInput">
          @for (segment of input.segments(); track segment.index) {
            @if (segment.editable) {
              <input hamurDurationFieldSegment [segment]="segment" class="duration-box-segment" />
            } @else {
              <span hamurDurationFieldSegment [segment]="segment" class="duration-box-segment"></span>
            }
          }
        </div>
        <button hamurDurationFieldClear class="duration-box-clear">×</button>
      </div>
    </div>
  `,
})
export default class Example {}
