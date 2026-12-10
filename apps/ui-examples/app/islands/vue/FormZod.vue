<script setup lang="ts">
import { ref } from 'vue'
import { Button } from '@hamur/ui-vue/button'
import { Field } from '@hamur/ui-vue/field'
import { Form } from '@hamur/ui-vue/form'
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

const errors = ref({})
async function onSubmit(values: Record<string, unknown>) {
  const response = await submitForm(values)
  errors.value = response.errors
}
</script>

<template>
  <Form class="stack" :errors="errors" @form-submit="onSubmit" v-bind="play('Form')">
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
</template>
