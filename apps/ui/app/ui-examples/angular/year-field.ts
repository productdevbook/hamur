import { Component } from '@angular/core'
import { YearField, YearFieldClear, YearFieldInput } from '@/components/ui/year-field/year-field'
import { Field, FieldLabel } from '@/components/ui/field/field'

@Component({
  selector: 'ui-year-field-demo',
  imports: [Field, FieldLabel, YearField, YearFieldClear, YearFieldInput],
  template: `
    <div uiField>
      <label uiFieldLabel>Birth year</label>
      <div uiYearField defaultValue="1990" today="2026-11-07" locale="en-US">
        <div uiYearFieldInput></div>
        <button uiYearFieldClear></button>
      </div>
    </div>
  `,
})
export class Example {}
