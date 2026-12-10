import { Field, FieldDescription, FieldLabel } from '@hamur/ui/solid/field'
import { MaskedInput, MaskedInputGuide, MaskedInputInput } from '@hamur/ui/solid/masked-input'

export default function MaskedInputDemo() {
  return (
    <Field class="w-64">
      <FieldLabel>Phone number</FieldLabel>
      <MaskedInput name="phone" mask="(999) 999-9999" defaultValue="555123">
        <MaskedInputInput autocomplete="tel-national" />
        <MaskedInputGuide />
      </MaskedInput>
      <FieldDescription>10-digit phone number</FieldDescription>
    </Field>
  )
}
