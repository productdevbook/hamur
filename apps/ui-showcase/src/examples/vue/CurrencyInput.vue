<script setup lang="ts">
import { CurrencyInput } from '@hamur/ui-vue/currency-input'
import { Field } from '@hamur/ui-vue/field'
import { play } from '../play'
</script>

<template>
  <Field.Root name="price" class="field">
    <Field.Label>Price</Field.Label>
    <CurrencyInput.Root
      class="currency-input"
      currency="USD"
      locale="en-US"
      min="0"
      v-bind="play('Root')"
    >
      <CurrencyInput.Input
        class="input currency-input-input"
        auto-complete="transaction-amount"
        v-bind="play('Input')"
      />
    </CurrencyInput.Root>
    <Field.Description class="muted">In US dollars.</Field.Description>
  </Field.Root>
</template>
