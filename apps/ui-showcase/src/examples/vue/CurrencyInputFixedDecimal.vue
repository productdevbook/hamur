<script setup lang="ts">
import { CurrencyInput } from '@hamur/ui-vue/currency-input'
import { Field } from '@hamur/ui-vue/field'
import { play } from '../play'
</script>

<template>
  <Field.Root name="tip" class="field">
    <Field.Label>Tip</Field.Label>
    <CurrencyInput.Root
      class="currency-input"
      currency="USD"
      locale="en-US"
      min="0"
      fixed-decimal-entry
      v-bind="play('Root')"
    >
      <CurrencyInput.Input class="input currency-input-input" v-bind="play('Input')" />
    </CurrencyInput.Root>
    <Field.Description class="muted">Type the cents too: 1025 is $10.25.</Field.Description>
  </Field.Root>
</template>
