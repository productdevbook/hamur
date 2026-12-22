import { Component } from '@angular/core'
import { DurationField } from '@hamur/ui-angular/duration-field'
import { Field } from '@hamur/ui-angular/field'

@Component({
  selector: 'duration-field-units-example',
  imports: [Field, DurationField],
  template: `
    <div class="stack">
      <div hamurFieldRoot class="field">
        <label hamurFieldLabel>Rental period</label>
        <div
          hamurDurationFieldRoot
          class="duration-box"
          largestUnit="days"
          defaultValue="P2DT3H"
        >
          <div hamurDurationFieldInput class="duration-box-input"></div>
        </div>
      </div>
      <div hamurFieldRoot class="field">
        <label hamurFieldLabel>Lap time</label>
        <div
          hamurDurationFieldRoot
          class="duration-box"
          largestUnit="minutes"
          granularity="millisecond"
          defaultValue="PT1M42.5S"
        >
          <div hamurDurationFieldInput class="duration-box-input"></div>
        </div>
      </div>
      <div hamurFieldRoot class="field">
        <label hamurFieldLabel>Clip length (h:mm:ss)</label>
        <div
          hamurDurationFieldRoot
          class="duration-box"
          unitDisplay="none"
          granularity="second"
          defaultValue="PT1H4M30S"
        >
          <div hamurDurationFieldInput class="duration-box-input"></div>
        </div>
      </div>
    </div>
  `,
})
export default class Example {}
