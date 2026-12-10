import { Field } from '@hamur/ui-react/field'
import { MaskedInput } from '@hamur/ui-react/masked-input'
import { play } from './_play'

export default function MaskedInputFormatOnBlurExample() {
  return (
    <Field.Root name="phone" className="field">
      <Field.Label>Phone number</Field.Label>
      <MaskedInput.Root
        className="masked-input"
        mask="(999) 999-9999"
        defaultValue="2125550123"
        formatOnBlur
        {...play('Root')}
      >
        <MaskedInput.Input
          className="input masked-input-input"
          autoComplete="tel-national"
          {...play('Input')}
        />
        <MaskedInput.Guide className="masked-input-guide" {...play('Guide')} />
      </MaskedInput.Root>
      <Field.Description className="muted">
        10 digits. Type them without punctuation; the field adds it when you leave.
      </Field.Description>
    </Field.Root>
  )
}
