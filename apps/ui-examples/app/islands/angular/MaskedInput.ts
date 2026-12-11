import { Component } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { MaskedInput } from '@hamur/ui-angular/masked-input'

@Component({
  selector: 'masked-input-example',
  imports: [Field, MaskedInput],
  template: `
    <div hamurFieldRoot name="phone" class="field">
      <label hamurFieldLabel>Phone number</label>
      <div
        hamurMaskedInputRoot
        class="masked-input"
        mask="(999) 999-9999"
        [normalizeValue]="withoutCountryCode"
      >
        <input hamurMaskedInputInput class="input masked-input-input" autocomplete="tel-national" />
        <span hamurMaskedInputGuide class="masked-input-guide"></span>
      </div>
      <p hamurFieldDescription class="muted">10 digits, area code first.</p>
    </div>
  `,
})
export default class Example {
  withoutCountryCode = (text: string) => text.replace(/^\+1\s*/, '')
}
