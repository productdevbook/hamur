import { Field } from '@hamur/ui-solid/field'
import { MaskedInput } from '@hamur/ui-solid/masked-input'
import { play } from '../play'

const withoutCountryCode = (text: string) => text.replace(/^\+1\s*/, '')

export default function MaskedInputExample() {
  return (
    <Field.Root name="phone" class="field">
      <Field.Label>Phone number</Field.Label>
      <MaskedInput.Root
        class="masked-input"
        mask="(999) 999-9999"
        normalizeValue={withoutCountryCode}
        {...play('Root')}
      >
        <MaskedInput.Input
          class="input masked-input-input"
          autocomplete="tel-national"
          {...play('Input')}
        />
        <MaskedInput.Guide class="masked-input-guide" {...play('Guide')} />
      </MaskedInput.Root>
      <Field.Description class="muted">10 digits, area code first.</Field.Description>
    </Field.Root>
  )
}
