<script setup lang="ts">
import { ref } from 'vue'
import { Editable } from '@hamur/ui-vue/editable'
import { Field } from '@hamur/ui-vue/field'
import { Form } from '@hamur/ui-vue/form'
import { play } from './_play'

const USERNAME = /^[a-z0-9-]+$/

const username = ref('')
const refused = ref('')
const submitted = ref('')
function onValueChange(next: string, details: { cancel: () => void }) {
  if (!USERNAME.test(next)) {
    details.cancel()
    refused.value = 'Use lowercase letters, digits and hyphens.'
    return
  }
  username.value = next
  refused.value = ''
}
function onFormSubmit(_values: unknown, details: { event: Event }) {
  const form = details.event.target as HTMLFormElement
  submitted.value = [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&')
}
</script>

<template>
  <Form class="stack" @form-submit="onFormSubmit">
    <Field.Root name="username" class="field">
      <Field.Label>Username</Field.Label>
      <Editable.Root
        :value="username"
        class="editable"
        required
        placeholder="Choose a username"
        v-bind="play('Root')"
        @value-change="onValueChange"
      >
        <Editable.Preview class="editable-preview" v-bind="play('Preview')" />
        <Editable.Input class="editable-input" v-bind="play('Input')" />
      </Editable.Root>
      <Field.Description class="muted">Lowercase letters, digits and hyphens.</Field.Description>
      <p v-if="refused" class="error">{{ refused }}</p>
      <Field.Error class="error" match="valueMissing">Choose a username.</Field.Error>
    </Field.Root>
    <button class="button" type="submit">Save</button>
    <pre v-if="submitted" class="output">{{ submitted }}</pre>
  </Form>
</template>
