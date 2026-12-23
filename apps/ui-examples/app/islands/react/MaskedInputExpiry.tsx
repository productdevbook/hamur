import { Field } from '@hamur/ui-react/field'
import { MaskedInput } from '@hamur/ui-react/masked-input'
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
    <Field.Root name="expiry" className="field" validationMode="onBlur" validate={validateMonth}>
      <Field.Label>Expiry date (MM/YY)</Field.Label>
      <MaskedInput.Root
        className="masked-input masked-input-short"
        mask="99/99"
        normalizeValue={shortYear}
        {...play('Root')}
      >
        <MaskedInput.Input
          className="input masked-input-input"
          autoComplete="cc-exp"
          {...play('Input')}
        />
        <MaskedInput.Guide className="masked-input-guide" {...play('Guide')} />
      </MaskedInput.Root>
      <Field.Description className="muted">Month and year, as on the card.</Field.Description>
      <Field.Error className="error" match="patternMismatch">
        Enter the month and the year.
      </Field.Error>
      <Field.Error className="error" match="customError" />
    </Field.Root>
  )
}
