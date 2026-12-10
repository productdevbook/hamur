import { Field, FieldDescription, FieldLabel } from '@hamur/ui/react/field'
import { MaskedInput, MaskedInputGuide, MaskedInputInput } from '@hamur/ui/react/masked-input'

export default function MaskedInputDemo() {
  return (
    <Field className="w-64">
      <FieldLabel>Phone number</FieldLabel>
      <MaskedInput name="phone" mask="(999) 999-9999" defaultValue="555123">
        <MaskedInputInput autoComplete="tel-national" />
        <MaskedInputGuide />
      </MaskedInput>
      <FieldDescription>10-digit phone number</FieldDescription>
    </Field>
  )
}
