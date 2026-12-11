<script setup lang="ts">
import { CurrencyInput } from '@hamur/ui-vue/currency-input'
import { Field } from '@hamur/ui-vue/field'
import { play } from './_play'
</script>

<template>
  <Field.Root name="transfer" class="field" validation-mode="onBlur">
    <Field.Label>Transfer</Field.Label>
    <CurrencyInput.Root
      class="currency-input"
      currency="USD"
      locale="en-US"
      min="10"
      max="5000"
      v-bind="play('Root')"
    >
      <CurrencyInput.Input
        class="input currency-input-input"
        auto-complete="transaction-amount"
        v-bind="play('Input')"
      />
    </CurrencyInput.Root>
    <Field.Description class="muted">From $10.00 to $5,000.00.</Field.Description>
    <Field.Error class="error" match="rangeUnderflow">The smallest transfer is $10.00.</Field.Error>
    <Field.Error class="error" match="rangeOverflow"
      >The largest transfer is $5,000.00.</Field.Error
    >
  </Field.Root>
</template>
