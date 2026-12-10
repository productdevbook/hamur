import { Field } from '@hamur/ui-react/field'
import { MaskedInput } from '@hamur/ui-react/masked-input'
import { play } from '../play'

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
    <Field.Root name="card" className="field" validationMode="onBlur" validate={validateCard}>
      <Field.Label>Card number</Field.Label>
      <MaskedInput.Root className="masked-input" mask={cardMask} {...play('Root')}>
        <MaskedInput.Input
          className="input masked-input-input"
          autoComplete="cc-number"
          {...play('Input')}
        />
        <MaskedInput.Guide className="masked-input-guide" {...play('Guide')} />
      </MaskedInput.Root>
      <Field.Description className="muted">
        16 digits; 15 for a card that starts with 34 or 37.
      </Field.Description>
      <Field.Error className="error" match="customError" />
    </Field.Root>
  )
}
