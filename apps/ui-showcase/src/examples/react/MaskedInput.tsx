import { Field } from '@hamur/ui-react/field'
import { MaskedInput } from '@hamur/ui-react/masked-input'
import { play } from '../play'

const withoutCountryCode = (text: string) => text.replace(/^\+1\s*/, '')

export default function MaskedInputExample() {
  return (
    <Field.Root name="phone" className="field">
      <Field.Label>Phone number</Field.Label>
      <MaskedInput.Root
        className="masked-input"
        mask="(999) 999-9999"
        normalizeValue={withoutCountryCode}
        {...play('Root')}
      >
        <MaskedInput.Input
          className="input masked-input-input"
          autoComplete="tel-national"
          {...play('Input')}
        />
        <MaskedInput.Guide className="masked-input-guide" {...play('Guide')} />
      </MaskedInput.Root>
      <Field.Description className="muted">10 digits, area code first.</Field.Description>
    </Field.Root>
  )
}
