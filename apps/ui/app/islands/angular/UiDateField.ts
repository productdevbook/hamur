import { Component } from '@angular/core'
import { DateField, DateFieldClear, DateFieldInput } from '@hamur/ui/angular/date-field/date-field'
import { Field, FieldLabel } from '@hamur/ui/angular/field/field'

// shadcn has no Date Field; its box is the Input's, its segments the text inside.
@Component({
  selector: 'ui-date-field-demo',
  imports: [Field, FieldLabel, DateField, DateFieldClear, DateFieldInput],
  template: `
    <div uiField>
      <label uiFieldLabel>Due date</label>
      <div uiDateField defaultValue="2026-11-07">
        <div uiDateFieldInput></div>
        <button uiDateFieldClear></button>
      </div>
    </div>
  `,
})
export default class Example {}
