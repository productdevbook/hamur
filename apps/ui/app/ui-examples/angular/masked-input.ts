import { Component } from '@angular/core'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field/field'
import {
  MaskedInput,
  MaskedInputGuide,
  MaskedInputInput,
} from '@/components/ui/masked-input/masked-input'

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
export class Example {}
