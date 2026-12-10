<script setup lang="ts">
import { ref } from 'vue'
import { Button } from '@hamur/ui-vue/button'
import { Field } from '@hamur/ui-vue/field'
import { Form } from '@hamur/ui-vue/form'
import { play } from '../play'

const serverErrors = ref<Record<string, string>>({})
const loading = ref(false)

async function onSubmit(values: Record<string, unknown>) {
  loading.value = true
  serverErrors.value = (await submitForm(values)).serverErrors ?? {}
  loading.value = false
}

// The server's answer, mimicked: a delay, then an error for some names.
async function submitForm(values: Record<string, unknown>) {
  await new Promise((resolve) => setTimeout(resolve, 1000))
  const username = values.username as string
  if (username === 'admin') {
    return { serverErrors: { username: "'admin' is reserved for system use" } }
  }
  // 50% chance the username is taken.
  if (Math.random() > 0.5) {
    return { serverErrors: { username: `${username} is unavailable` } }
  }
  return {}
}
</script>

<template>
  <Form class="stack" :errors="serverErrors" @form-submit="onSubmit" v-bind="play('Form')">
    <Field.Root name="username" class="field">
      <Field.Label>Username</Field.Label>
      <Field.Control
        class="input"
        type="text"
        autocomplete="username"
        required
        default-value="admin"
        placeholder="e.g. alice132"
      />
      <Field.Error class="error" />
    </Field.Root>
    <Button class="button" type="submit" :disabled="loading" focusable-when-disabled>Submit</Button>
  </Form>
</template>
