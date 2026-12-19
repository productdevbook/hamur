<script setup lang="ts">
import { ref } from 'vue'
import { Field } from '@hamur/ui-vue/field'
import { Form } from '@hamur/ui-vue/form'
import { DateTimeField } from '@hamur/ui-vue/date-time-field'

const submitted = ref('')
function onFormSubmit(_values: unknown, details: { event: Event }) {
  const form = details.event.target as HTMLFormElement
  submitted.value = [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&')
}
</script>

<template>
  <Form class="stack" @form-submit="onFormSubmit">
    <Field.Root name="starts" class="field">
      <Field.Label>Starts at</Field.Label>
      <DateTimeField.Root class="date-field" locale="en-US" today="2026-11-07" required>
        <DateTimeField.Input class="date-field-input" />
      </DateTimeField.Root>
      <Field.Error class="error" />
    </Field.Root>
    <button class="button" type="submit">Save</button>
    <pre v-if="submitted" class="output">{{ submitted }}</pre>
  </Form>
</template>
