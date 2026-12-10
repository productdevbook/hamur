import { Field } from '@hamur/ui-react/field'
import { MaskedInput } from '@hamur/ui-react/masked-input'
import { play } from '../play'

const validateMonth = (value: unknown) =>
  typeof value === 'string' && value.length === 4 && !/^(0[1-9]|1[0-2])/.test(value)
    ? 'The month is 01 to 12.'
    : null

export default function MaskedInputExpiryExample() {
  return (
    <Field.Root name="expiry" className="field" validationMode="onBlur" validate={validateMonth}>
      <Field.Label>Expiry date</Field.Label>
      <MaskedInput.Root className="masked-input masked-input-short" mask="99/99" {...play('Root')}>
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
