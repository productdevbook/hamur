<script setup lang="ts">
import { ref } from 'vue'
import { DateField } from '@hamur/ui-vue/date-field'
import { Field } from '@hamur/ui-vue/field'
import { Form } from '@hamur/ui-vue/form'

const submitted = ref('')
function onFormSubmit(_values: unknown, details: { event: Event }) {
  const form = details.event.target as HTMLFormElement
  submitted.value = [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&')
}
</script>

<template>
  <Form class="stack" @form-submit="onFormSubmit">
    <Field.Root name="due" class="field">
      <Field.Label>Due date</Field.Label>
      <DateField.Root class="date-field" locale="en-US" today="2026-11-07" required>
        <DateField.Input class="date-field-input" />
      </DateField.Root>
      <Field.Error class="error" />
    </Field.Root>
    <button class="button" type="submit">Save</button>
    <pre v-if="submitted" class="output">{{ submitted }}</pre>
  </Form>
</template>
