import { Component } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { MaskedInput } from '@hamur/ui-angular/masked-input'

function passesLuhn(digits: string) {
  let sum = 0
  for (let index = 0; index < digits.length; index += 1) {
    let digit = Number(digits[digits.length - 1 - index])
    if (index % 2 === 1) {
      digit *= 2
      if (digit > 9) digit -= 9
    }
    sum += digit
  }
  return sum % 10 === 0
}

@Component({
  selector: 'masked-input-card-example',
  imports: [Field, MaskedInput],
  template: `
    <div hamurFieldRoot name="card" class="field" validationMode="onBlur" [validate]="validateCard">
      <label hamurFieldLabel>Card number</label>
      <div hamurMaskedInputRoot class="masked-input" [mask]="cardMask">
        <input hamurMaskedInputInput class="input masked-input-input" autocomplete="cc-number" />
        <span hamurMaskedInputGuide class="masked-input-guide"></span>
      </div>
      <p hamurFieldDescription class="muted">16 digits; 15 for a card that starts with 34 or 37.</p>
      <div hamurFieldError class="error" match="customError"></div>
    </div>
  `,
})
export default class Example {
  cardMask = (value: string) => (/^3[47]/.test(value) ? '9999 999999 99999' : '9999 9999 9999 9999')

  validateCard = (value: unknown) =>
    typeof value === 'string' && value.length > 0 && !passesLuhn(value)
      ? 'Check the card number: a digit is wrong.'
      : null
}
