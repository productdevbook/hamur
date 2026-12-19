<script setup lang="ts">
import { ref } from 'vue'
import { ColorSwatchPicker } from '@hamur/ui-vue/color-swatch-picker'
import { Field } from '@hamur/ui-vue/field'
import { Form } from '@hamur/ui-vue/form'
import { play } from './_play'

const tokens = [
  { name: 'Danger', value: '#e5484d' },
  { name: 'Warning', value: '#f76b15' },
  { name: 'Caution', value: '#ffc53d' },
  { name: 'Success', value: '#46a758' },
  { name: 'Info', value: '#0090ff' },
  { name: 'Brand', value: '#8e4ec6' },
]
const submitted = ref('')
function onFormSubmit(_values: unknown, details: { event: Event }) {
  const form = details.event.target as HTMLFormElement
  submitted.value = [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&')
}
</script>

<template>
  <Form class="stack" @form-submit="onFormSubmit">
    <Field.Root name="accent" class="field">
      <Field.Label>Accent token</Field.Label>
      <ColorSwatchPicker.Root class="color-swatch-picker" required v-bind="play('Root')">
        <ColorSwatchPicker.Item
          v-for="t in tokens"
          :key="t.value"
          :value="t.value"
          :aria-label="t.name"
          class="color-swatch-picker-item"
          v-bind="play('Item')"
        />
      </ColorSwatchPicker.Root>
      <Field.Description class="muted">Buttons and links use this token.</Field.Description>
      <Field.Error class="error" match="valueMissing"
        >Choose an accent token before you save.</Field.Error
      >
    </Field.Root>
    <button class="button" type="submit">Save</button>
    <pre v-if="submitted" class="output">{{ submitted }}</pre>
  </Form>
</template>
