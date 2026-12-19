import { Field } from '@hamur/ui-react/field'
import { play } from './_play'

const taken = ['ada', 'grace', 'linus']

const checkUsername = async (value: unknown) => {
  const name = String(value ?? '')
    .trim()
    .toLowerCase()
  if (name.length === 0) return null
  if (name.length < 3) return 'Use at least 3 characters.'
  await new Promise((resolve) => setTimeout(resolve, 300))
  return taken.includes(name) ? `"${name}" is taken. Try another name.` : null
}

export default function FieldAsyncValidationExample() {
  return (
    <Field.Root
      name="username"
      className="field"
      validationMode="onChange"
      validationDebounceTime={200}
      validate={checkUsername}
      {...play('Root')}
    >
      <Field.Label {...play('Label')}>Username</Field.Label>
      <Field.Control className="input" autoComplete="username" {...play('Control')} />
      <Field.Description className="muted" {...play('Description')}>
        At least 3 characters. ada, grace and linus are taken.
      </Field.Description>
      <Field.Error className="error" {...play('Error')} />
    </Field.Root>
  )
}
