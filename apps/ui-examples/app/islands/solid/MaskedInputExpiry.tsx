import { Field } from '@hamur/ui-solid/field'
import { MaskedInput } from '@hamur/ui-solid/masked-input'
import { play } from './_play'

const validateMonth = (value: unknown) =>
  typeof value === 'string' && value.length === 4 && !/^(0[1-9]|1[0-2])/.test(value)
    ? 'The month is 01 to 12.'
    : null

const shortYear = (text: string) =>
  text
    .trim()
    .replace(/^20(\d\d)\D(\d\d)$/, '$2/$1')
    .replace(/^(\d)\D+20(\d\d)$/, '0$1/$2')
    .replace(/^(\d\d)\D*20(\d\d)$/, '$1$2')

export default function MaskedInputExpiryExample() {
  return (
    <Field.Root name="expiry" class="field" validationMode="onBlur" validate={validateMonth}>
      <Field.Label>Expiry date (MM/YY)</Field.Label>
      <MaskedInput.Root
        class="masked-input masked-input-short"
        mask="99/99"
        normalizeValue={shortYear}
        {...play('Root')}
      >
        <MaskedInput.Input
          class="input masked-input-input"
          autocomplete="cc-exp"
          {...play('Input')}
        />
        <MaskedInput.Guide class="masked-input-guide" {...play('Guide')} />
      </MaskedInput.Root>
      <Field.Description class="muted">Month and year, as on the card.</Field.Description>
      <Field.Error class="error" match="patternMismatch">
        Enter the month and the year.
      </Field.Error>
      <Field.Error class="error" match="customError" />
    </Field.Root>
  )
}
