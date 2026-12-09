<script setup lang="ts">
import { ref } from 'vue'
import { AngleSlider } from '@hamur/ui-vue/angle-slider'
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
    <Field.Root name="heading" class="field angle-slider-field">
      <Field.Label>Heading</Field.Label>
      <AngleSlider.Root class="angle-slider" :default-value="90" :step="5">
        <AngleSlider.Control class="angle-slider-control">
          <AngleSlider.Indicator class="angle-slider-indicator" />
          <AngleSlider.Value class="angle-slider-value" />
          <AngleSlider.Thumb class="slider-thumb angle-slider-thumb" />
        </AngleSlider.Control>
      </AngleSlider.Root>
      <Field.Description class="muted">
        Arrows turn it by 5°, Shift and Page Up or Down by 15°.
      </Field.Description>
    </Field.Root>
    <button class="button" type="submit">Send</button>
    <pre v-if="submitted" class="output">{{ submitted }}</pre>
  </Form>
</template>
