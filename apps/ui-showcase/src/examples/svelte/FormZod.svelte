<script lang="ts">
  import { Button } from '@hamur/ui-svelte/button'
  import { Field } from '@hamur/ui-svelte/field'
  import { Form } from '@hamur/ui-svelte/form'
  import { play } from '../play'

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

  let errors = $state({})
  async function onSubmit(values: Record<string, unknown>) {
    const response = await submitForm(values)
    errors = response.errors
  }
</script>

<Form class="stack" {errors} {...play('Form', { onFormSubmit: onSubmit })}>
  <Field.Root name="name" class="field">
    <Field.Label>Name</Field.Label>
    <Field.Control class="input" placeholder="Enter name" />
    <Field.Error class="error" />
  </Field.Root>
  <Field.Root name="age" class="field">
    <Field.Label>Age</Field.Label>
    <Field.Control class="input" placeholder="Enter age" />
    <Field.Error class="error" />
  </Field.Root>
  <Button class="button" type="submit">Submit</Button>
</Form>
