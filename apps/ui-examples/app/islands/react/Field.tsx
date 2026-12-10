import { Field } from '@hamur/ui-react/field'
import { play } from './_play'

export default function FieldExample() {
  return (
    <Field.Root name="email" className="field" validationMode="onBlur" {...play('Root')}>
      <Field.Label {...play('Label')}>Email</Field.Label>
      <Field.Control
        className="input"
        type="email"
        required
        placeholder="name@example.com"
        {...play('Control')}
      />
      <Field.Description className="muted" {...play('Description')}>
        We never share your address.
      </Field.Description>
      <Field.Error className="error" {...play('Error')} />
    </Field.Root>
  )
}
