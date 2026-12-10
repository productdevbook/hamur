import { Field } from '@hamur/ui-solid/field'
import { MaskedInput } from '@hamur/ui-solid/masked-input'
import { play } from './_play'

export default function MaskedInputFormatOnBlurExample() {
  return (
    <Field.Root name="phone" class="field">
      <Field.Label>Phone number</Field.Label>
      <MaskedInput.Root
        class="masked-input"
        mask="(999) 999-9999"
        defaultValue="2125550123"
        formatOnBlur
        {...play('Root')}
      >
        <MaskedInput.Input
          class="input masked-input-input"
          autocomplete="tel-national"
          {...play('Input')}
        />
        <MaskedInput.Guide class="masked-input-guide" {...play('Guide')} />
      </MaskedInput.Root>
      <Field.Description class="muted">
        10 digits. Type them without punctuation; the field adds it when you leave.
      </Field.Description>
    </Field.Root>
  )
}
