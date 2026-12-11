import { Component } from '@angular/core'
import { Label } from '@hamur/ui/angular/label/label'
import {
  NumberField,
  NumberFieldDecrement,
  NumberFieldGroup,
  NumberFieldIncrement,
  NumberFieldInput,
  NumberFieldScrubArea,
} from '@hamur/ui/angular/number-field/number-field'

@Component({
  selector: 'ui-number-field-demo',
  imports: [
    Label,
    NumberField,
    NumberFieldDecrement,
    NumberFieldGroup,
    NumberFieldIncrement,
    NumberFieldInput,
    NumberFieldScrubArea,
  ],
  template: `
    <div uiNumberField id="number-field-demo" [defaultValue]="1" [min]="0">
      <span uiNumberFieldScrubArea>
        <label uiLabel for="number-field-demo">Quantity</label>
      </span>
      <div uiNumberFieldGroup>
        <button uiNumberFieldDecrement></button>
        <input uiNumberFieldInput />
        <button uiNumberFieldIncrement></button>
      </div>
    </div>
  `,
})
export default class Example {}
