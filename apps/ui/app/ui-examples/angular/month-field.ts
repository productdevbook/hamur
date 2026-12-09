import { Component } from '@angular/core'
import {
  MonthField,
  MonthFieldClear,
  MonthFieldInput,
} from '@/components/ui/month-field/month-field'
import { Field, FieldLabel } from '@/components/ui/field/field'

@Component({
  selector: 'ui-month-field-demo',
  imports: [Field, FieldLabel, MonthField, MonthFieldClear, MonthFieldInput],
  template: `
    <div uiField>
      <label uiFieldLabel>Card expiry</label>
      <div uiMonthField defaultValue="2028-04" today="2026-11-07" locale="en-US">
        <div uiMonthFieldInput></div>
        <button uiMonthFieldClear></button>
      </div>
    </div>
  `,
})
export class Example {}
