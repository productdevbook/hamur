<script setup lang="ts">
import { ref } from 'vue'
import { Field } from '@hamur/ui-vue/field'
import { Form } from '@hamur/ui-vue/form'
import { Rating } from '@hamur/ui-vue/rating'

const stars = [1, 2, 3, 4, 5]
const submitted = ref('')
function onFormSubmit(_values: unknown, details: { event: Event }) {
  const form = details.event.target as HTMLFormElement
  submitted.value = [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&')
}
</script>

<template>
  <Form class="stack" @form-submit="onFormSubmit">
    <Field.Root name="stay" class="field">
      <Field.Label class="rating-label">Rate your stay</Field.Label>
      <Rating.Root class="rating" required>
        <Rating.Item v-for="star in stars" :key="star" :value="star" class="rating-item" />
      </Rating.Root>
      <Field.Description class="muted">From 1 star (poor) to 5 (excellent).</Field.Description>
      <Field.Error class="error" match="valueMissing">Choose a rating before you send.</Field.Error>
    </Field.Root>
    <button class="button" type="submit">Send</button>
    <pre v-if="submitted" class="output">{{ submitted }}</pre>
  </Form>
</template>
