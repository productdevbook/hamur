import { Component } from '@angular/core'
import {
  DateTimeField,
  DateTimeFieldClear,
  DateTimeFieldInput,
} from '@hamur/ui/angular/date-time-field/date-time-field'
import { Field, FieldLabel } from '@hamur/ui/angular/field/field'

// shadcn has no Date Time Field; its box is the Input's, its segments the text inside.
@Component({
  selector: 'ui-date-time-field-demo',
  imports: [Field, FieldLabel, DateTimeField, DateTimeFieldClear, DateTimeFieldInput],
  template: `
    <div uiField>
      <label uiFieldLabel>Meeting</label>
      <div uiDateTimeField defaultValue="2026-11-07T14:30" [hourCycle]="12">
        <div uiDateTimeFieldInput></div>
        <button uiDateTimeFieldClear></button>
      </div>
    </div>
  `,
})
export default class Example {}
