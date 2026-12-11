import { Component } from '@angular/core'
import { Field, FieldDescription, FieldLabel } from '@hamur/ui/angular/field/field'
import {
  MaskedInput,
  MaskedInputGuide,
  MaskedInputInput,
} from '@hamur/ui/angular/masked-input/masked-input'

@Component({
  selector: 'ui-masked-input-demo',
  imports: [Field, FieldDescription, FieldLabel, MaskedInput, MaskedInputGuide, MaskedInputInput],
  template: `
    <div uiField class="w-64">
      <label uiFieldLabel>Phone number</label>
      <div uiMaskedInput name="phone" mask="(999) 999-9999" defaultValue="555123">
        <input uiMaskedInputInput autocomplete="tel-national" />
        <span uiMaskedInputGuide></span>
      </div>
      <p uiFieldDescription>10-digit phone number</p>
    </div>
  `,
})
export default class Example {}
