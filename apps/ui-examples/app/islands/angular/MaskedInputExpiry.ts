import { Component } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { MaskedInput } from '@hamur/ui-angular/masked-input'

@Component({
  selector: 'masked-input-expiry-example',
  imports: [Field, MaskedInput],
  template: `
    <div
      hamurFieldRoot
      name="expiry"
      class="field"
      validationMode="onBlur"
      [validate]="validateMonth"
    >
      <label hamurFieldLabel>Expiry date (MM/YY)</label>
      <div hamurMaskedInputRoot class="masked-input masked-input-short" mask="99/99" [normalizeValue]="shortYear">
        <input hamurMaskedInputInput class="input masked-input-input" autocomplete="cc-exp" />
        <span hamurMaskedInputGuide class="masked-input-guide"></span>
      </div>
      <p hamurFieldDescription class="muted">Month and year, as on the card.</p>
      <div hamurFieldError class="error" match="patternMismatch">Enter the month and the year.</div>
      <div hamurFieldError class="error" match="customError"></div>
    </div>
  `,
})
export default class Example {
  shortYear = (text: string) =>
    text
      .trim()
      .replace(/^20(\d\d)\D(\d\d)$/, '$2/$1')
      .replace(/^(\d)\D+20(\d\d)$/, '0$1/$2')
      .replace(/^(\d\d)\D*20(\d\d)$/, '$1$2')

  validateMonth = (value: unknown) =>
    typeof value === 'string' && value.length === 4 && !/^(0[1-9]|1[0-2])/.test(value)
      ? 'The month is 01 to 12.'
      : null
}
