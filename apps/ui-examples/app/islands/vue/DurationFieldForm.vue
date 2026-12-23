<script setup lang="ts">
import { ref } from 'vue'
import { DurationField } from '@hamur/ui-vue/duration-field'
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
    <Field.Root name="shift" class="field">
      <Field.Label>Shift length (at most 12 hours)</Field.Label>
      <DurationField.Root class="duration-box" max="PT12H" required>
        <DurationField.Input class="duration-box-input" />
      </DurationField.Root>
      <Field.Error class="duration-error" />
    </Field.Root>
    <button class="button" type="submit">Save</button>
    <pre v-if="submitted" class="duration-result">{{ submitted }}</pre>
  </Form>
</template>
