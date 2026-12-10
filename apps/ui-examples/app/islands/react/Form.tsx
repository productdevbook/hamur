import * as React from 'react'
import { Field } from '@hamur/ui-react/field'
import { Form } from '@hamur/ui-react/form'
import { Switch } from '@hamur/ui-react/switch'
import { play } from './_play'

export default function FormExample() {
  const [values, setValues] = React.useState<unknown>(null)
  return (
    <Form className="stack" {...play('Form', { onFormSubmit: (next: unknown) => setValues(next) })}>
      <Field.Root name="name" className="field">
        <Field.Label>Name</Field.Label>
        <Field.Control className="input" required placeholder="Ada Lovelace" />
        <Field.Error className="error" />
      </Field.Root>
      <Field.Root name="news" className="field">
        <Field.Label className="row">
          <Switch.Root className="switch">
            <Switch.Thumb className="thumb" />
          </Switch.Root>
          Send me the newsletter
        </Field.Label>
      </Field.Root>
      <button className="button" type="submit">
        Subscribe
      </button>
      {values ? <pre className="output">{JSON.stringify(values)}</pre> : null}
    </Form>
  )
}
