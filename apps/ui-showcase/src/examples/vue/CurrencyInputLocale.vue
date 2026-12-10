<script setup lang="ts">
import { ref } from 'vue'
import { CurrencyInput } from '@hamur/ui-vue/currency-input'
import { Field } from '@hamur/ui-vue/field'
import { play } from '../play'

const locales = [
  ['en-US', 'English (United States)'],
  ['de-DE', 'German (Germany)'],
  ['fr-FR', 'French (France)'],
  ['en-IN', 'English (India)'],
  ['ar-EG', 'Arabic (Egypt)'],
]
const locale = ref('en-US')
</script>

<template>
  <div class="stack">
    <label class="field">
      Locale
      <select v-model="locale" class="input currency-input-locale">
        <option v-for="[code, name] in locales" :key="code" :value="code">{{ name }}</option>
      </select>
    </label>
    <Field.Root name="budget" class="field">
      <Field.Label>Budget</Field.Label>
      <CurrencyInput.Root
        class="currency-input"
        currency="EUR"
        :locale="locale"
        default-value="1234567.89"
        v-bind="play('Root')"
      >
        <CurrencyInput.Input class="input currency-input-input" v-bind="play('Input')" />
      </CurrencyInput.Root>
      <Field.Description class="muted">In euros; type . or , for the decimals.</Field.Description>
    </Field.Root>
  </div>
</template>
