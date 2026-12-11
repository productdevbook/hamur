<script setup lang="ts">
import { ref } from 'vue'
import { Field } from '@hamur/ui-vue/field'
import { Form } from '@hamur/ui-vue/form'
import { TextareaAutosize } from '@hamur/ui-vue/textarea-autosize'
import { play } from './_play'

const FEEDBACK = 'Fast checkout.\nClear prices.'
const submitted = ref('')
function onFormSubmit(_values: unknown, details: { event: Event }) {
  const form = details.event.target as HTMLFormElement
  submitted.value = [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&')
}
</script>

<template>
  <Form class="stack" @form-submit="onFormSubmit">
    <Field.Root name="feedback" class="field">
      <Field.Label>Feedback</Field.Label>
      <TextareaAutosize
        class="textarea-autosize"
        :default-value="FEEDBACK"
        :min-rows="3"
        :max-rows="8"
        required
        v-bind="play('TextareaAutosize')"
      />
      <Field.Error class="error" match="valueMissing">Write some feedback.</Field.Error>
    </Field.Root>
    <div class="row">
      <button class="button" type="submit">Send</button>
      <button class="button" type="reset" @click="submitted = ''">Reset</button>
    </div>
    <pre v-if="submitted" class="output">{{ submitted }}</pre>
  </Form>
</template>
