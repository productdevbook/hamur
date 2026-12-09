<script setup lang="ts">
import { ref } from 'vue'
import { CurrencyInput } from '@hamur/ui-vue/currency-input'
import { Field } from '@hamur/ui-vue/field'
import { play } from '../play'

const currencies = ['EUR', 'JPY', 'KWD', 'TRY', 'USD']
const currencyNames = new Intl.DisplayNames('en-US', { type: 'currency' })
const currency = ref('USD')
const value = ref<string | null>('1234.56')
const change = ref('none yet')
function onValueChange(next: string | null, details: { reason: string }) {
  value.value = next
  change.value = details.reason
}
</script>

<template>
  <div class="stack">
    <label class="field">
      Currency
      <select
        v-model="currency"
        class="input currency-input-currency"
        autocomplete="transaction-currency"
      >
        <option v-for="code in currencies" :key="code" :value="code">
          {{ currencyNames.of(code) }}
        </option>
      </select>
    </label>
    <Field.Root name="amount" class="field">
      <Field.Label>Amount</Field.Label>
      <CurrencyInput.Root
        class="currency-input"
        :currency="currency"
        locale="en-US"
        min="0"
        :value="value"
        v-bind="play('Root')"
        @value-change="onValueChange"
      >
        <CurrencyInput.Input
          class="input currency-input-input"
          auto-complete="transaction-amount"
          v-bind="play('Input')"
        />
      </CurrencyInput.Root>
      <Field.Description class="muted">
        Each currency keeps its own number of decimals.
      </Field.Description>
    </Field.Root>
    <p class="muted currency-input-value">Value: {{ value ?? '(empty)' }}</p>
    <p class="muted currency-input-change">Last change: {{ change }}</p>
    <p class="muted currency-input-summary">
      You send: {{ CurrencyInput.format(value, { currency, locale: 'en-US' }) || 'nothing' }}
    </p>
  </div>
</template>
