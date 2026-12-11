<script setup lang="ts">
import { ref } from 'vue'
import { CurrencyInput } from '@hamur/ui-vue/currency-input'
import { Field } from '@hamur/ui-vue/field'
import { Form } from '@hamur/ui-vue/form'
import { play } from './_play'

const submitted = ref('')
function onFormSubmit(_values: unknown, details: { event: Event }) {
  const form = details.event.target as HTMLFormElement
  submitted.value = [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&')
}
</script>

<template>
  <Form class="stack" @form-submit="onFormSubmit">
    <Field.Root name="amount" class="field">
      <Field.Label>Amount</Field.Label>
      <CurrencyInput.Root
        class="currency-input"
        currency="USD"
        locale="en-US"
        min="0"
        max="5000"
        default-value="250"
        required
        v-bind="play('Root')"
      >
        <CurrencyInput.Input
          class="input currency-input-input"
          auto-complete="transaction-amount"
          v-bind="play('Input')"
        />
      </CurrencyInput.Root>
      <Field.Description class="muted">Up to $5,000.00.</Field.Description>
      <Field.Error class="error" match="valueMissing">Enter an amount.</Field.Error>
      <Field.Error class="error" match="rangeOverflow">Enter at most $5,000.00.</Field.Error>
    </Field.Root>
    <div class="row">
      <button class="button" type="submit">Send</button>
      <button class="button" type="reset" @click="submitted = ''">Reset</button>
    </div>
    <pre v-if="submitted" class="output">{{ submitted }}</pre>
  </Form>
</template>
