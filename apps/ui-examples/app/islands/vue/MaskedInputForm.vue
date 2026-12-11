<script setup lang="ts">
import { ref } from 'vue'
import { Field } from '@hamur/ui-vue/field'
import { Form } from '@hamur/ui-vue/form'
import { MaskedInput } from '@hamur/ui-vue/masked-input'
import { play } from './_play'

const submitted = ref('')
function onFormSubmit(_values: unknown, details: { event: Event }) {
  const form = details.event.target as HTMLFormElement
  submitted.value = [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&')
}
</script>

<template>
  <Form class="stack" @form-submit="onFormSubmit">
    <Field.Root name="phone" class="field">
      <Field.Label>Phone number</Field.Label>
      <MaskedInput.Root
        class="masked-input"
        mask="(999) 999-9999"
        default-value="2125550123"
        required
        v-bind="play('Root')"
      >
        <MaskedInput.Input
          class="input masked-input-input"
          autocomplete="tel-national"
          v-bind="play('Input')"
        />
        <MaskedInput.Guide class="masked-input-guide" v-bind="play('Guide')" />
      </MaskedInput.Root>
      <Field.Description class="muted">10 digits, area code first.</Field.Description>
      <Field.Error class="error" match="valueMissing">Enter a phone number.</Field.Error>
      <Field.Error class="error" match="patternMismatch">Enter all 10 digits.</Field.Error>
    </Field.Root>
    <div class="row">
      <button class="button" type="submit">Send</button>
      <button class="button" type="reset" @click="submitted = ''">Reset</button>
    </div>
    <pre v-if="submitted" class="output">{{ submitted }}</pre>
  </Form>
</template>
