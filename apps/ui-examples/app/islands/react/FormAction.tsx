import * as React from 'react'
import { Button } from '@hamur/ui-react/button'
import { Field } from '@hamur/ui-react/field'
import { Form } from '@hamur/ui-react/form'
import { play } from './_play'

interface FormState {
  serverErrors?: Record<string, string>
}

export default function FormActionExample() {
  const [state, formAction, loading] = React.useActionState<FormState, FormData>(submitForm, {})
  return (
    <Form className="stack" errors={state.serverErrors} action={formAction} {...play('Form')}>
      <Field.Root name="username" className="field">
        <Field.Label>Username</Field.Label>
        <Field.Control
          className="input"
          type="text"
          autoComplete="username"
          required
          defaultValue="admin"
          placeholder="e.g. alice132"
        />
        <Field.Error className="error" />
      </Field.Root>
      <Button className="button" type="submit" disabled={loading} focusableWhenDisabled>
        Submit
      </Button>
    </Form>
  )
}

// A server function in a framework that has them (`'use server'` in Next.js).
async function submitForm(_previousState: FormState, formData: FormData): Promise<FormState> {
  // Mimic a server response.
  await new Promise((resolve) => setTimeout(resolve, 1000))
  const username = formData.get('username') as string | null
  if (username === 'admin') {
    return { serverErrors: { username: "'admin' is reserved for system use" } }
  }
  // 50% chance the username is taken.
  if (Math.random() > 0.5) {
    return { serverErrors: { username: `${username} is unavailable` } }
  }
  return {}
}
