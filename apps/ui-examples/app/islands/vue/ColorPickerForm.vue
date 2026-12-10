<script setup lang="ts">
import { ref } from 'vue'
import { ColorPicker } from '@hamur/ui-vue/color-picker'
import { ColorSwatchPicker } from '@hamur/ui-vue/color-swatch-picker'
import { Field } from '@hamur/ui-vue/field'
import { Form } from '@hamur/ui-vue/form'

const presets = ['#e5484d', '#f76b15', '#ffc53d', '#46a758', '#0090ff', '#8e4ec6']
const submitted = ref('')
function onFormSubmit(_values: unknown, details: { event: Event }) {
  const form = details.event.target as HTMLFormElement
  submitted.value = [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&')
}
</script>

<template>
  <Form class="stack" @form-submit="onFormSubmit">
    <Field.Root name="brand" class="field">
      <Field.Label>Brand color</Field.Label>
      <ColorPicker.Root class="color-picker" required>
        <ColorPicker.Input class="input color-picker-input" placeholder="#rrggbb" />
        <ColorSwatchPicker.Root class="color-swatch-picker" aria-label="Presets">
          <ColorSwatchPicker.Item
            v-for="color in presets"
            :key="color"
            :value="color"
            class="color-swatch-picker-item"
          />
        </ColorSwatchPicker.Root>
      </ColorPicker.Root>
      <Field.Description class="muted">Type a color or pick a preset.</Field.Description>
      <Field.Error class="error" match="valueMissing">
        Choose a brand color before you send.
      </Field.Error>
    </Field.Root>
    <button class="button" type="submit">Send</button>
    <pre v-if="submitted" class="output">{{ submitted }}</pre>
  </Form>
</template>
