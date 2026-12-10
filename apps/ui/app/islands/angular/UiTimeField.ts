import { Component } from '@angular/core'
import { TimeField, TimeFieldClear, TimeFieldInput } from '@hamur/ui/angular/time-field/time-field'
import { Field, FieldLabel } from '@hamur/ui/angular/field/field'

// shadcn has no Time Field; its box is the Input's, its segments the text inside.
@Component({
  selector: 'ui-time-field-demo',
  imports: [Field, FieldLabel, TimeField, TimeFieldClear, TimeFieldInput],
  template: `
    <div uiField>
      <label uiFieldLabel>Start time</label>
      <div uiTimeField defaultValue="14:30" [hourCycle]="12">
        <div uiTimeFieldInput></div>
        <button uiTimeFieldClear></button>
      </div>
    </div>
  `,
})
export default class Example {}
