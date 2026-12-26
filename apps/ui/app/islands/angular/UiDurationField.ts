import { Component } from '@angular/core'
import {
  DurationField,
  DurationFieldClear,
  DurationFieldInput,
} from '@hamur/ui/angular/duration-field/duration-field'
import { Field, FieldLabel } from '@hamur/ui/angular/field/field'

@Component({
  selector: 'ui-duration-field-demo',
  imports: [Field, FieldLabel, DurationField, DurationFieldClear, DurationFieldInput],
  template: `
    <div uiField>
      <label uiFieldLabel>Travel time</label>
      <div uiDurationField defaultValue="PT1H30M" granularity="minute">
        <div uiDurationFieldInput></div>
        <button uiDurationFieldClear></button>
      </div>
    </div>
  `,
})
export default class Example {}
