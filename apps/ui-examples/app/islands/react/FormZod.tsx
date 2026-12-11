import * as React from 'react'
import { Button } from '@hamur/ui-react/button'
import { Field } from '@hamur/ui-react/field'
import { Form } from '@hamur/ui-react/form'
import { play } from './_play'

// The checks of a schema library such as Zod, with its flattened field errors:
// z.object({ name: z.string().min(1), age: z.coerce.number().positive() })
function fieldErrors(values: Record<string, unknown>) {
  const errors: Record<string, string[]> = {}
  if (String(values.name ?? '').length < 1) errors.name = ['Name is required']
  const age = Number(values.age)
  if (Number.isNaN(age)) errors.age = ['Age must be a number']
  else if (!(age > 0)) errors.age = ['Age must be a positive number']
  return errors
}

async function submitForm(values: Record<string, unknown>) {
  return { errors: fieldErrors(values) }
}

export default function FormZodExample() {
  const [errors, setErrors] = React.useState({})
  return (
    <Form
      className="stack"
      errors={errors}
      {...play('Form', {
        onFormSubmit: async (values: Record<string, unknown>) => {
          const response = await submitForm(values)
          setErrors(response.errors)
        },
      })}
    >
      <Field.Root name="name" className="field">
        <Field.Label>Name</Field.Label>
        <Field.Control className="input" placeholder="Enter name" />
        <Field.Error className="error" />
      </Field.Root>
      <Field.Root name="age" className="field">
        <Field.Label>Age</Field.Label>
        <Field.Control className="input" placeholder="Enter age" />
        <Field.Error className="error" />
      </Field.Root>
      <Button className="button" type="submit">
        Submit
      </Button>
    </Form>
  )
}
