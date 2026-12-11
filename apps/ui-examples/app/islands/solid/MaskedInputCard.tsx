import { Field } from '@hamur/ui-solid/field'
import { MaskedInput } from '@hamur/ui-solid/masked-input'
import { play } from './_play'

const cardMask = (value: string) =>
  /^3[47]/.test(value) ? '9999 999999 99999' : '9999 9999 9999 9999'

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

const validateCard = (value: unknown) =>
  typeof value === 'string' && value.length > 0 && !passesLuhn(value)
    ? 'Check the card number: a digit is wrong.'
    : null

export default function MaskedInputCardExample() {
  return (
    <Field.Root name="card" class="field" validationMode="onBlur" validate={validateCard}>
      <Field.Label>Card number</Field.Label>
      <MaskedInput.Root class="masked-input" mask={cardMask} {...play('Root')}>
        <MaskedInput.Input
          class="input masked-input-input"
          autocomplete="cc-number"
          {...play('Input')}
        />
        <MaskedInput.Guide class="masked-input-guide" {...play('Guide')} />
      </MaskedInput.Root>
      <Field.Description class="muted">
        16 digits; 15 for a card that starts with 34 or 37.
      </Field.Description>
      <Field.Error class="error" match="customError" />
    </Field.Root>
  )
}
