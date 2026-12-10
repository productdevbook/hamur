<script setup lang="ts">
import { CurrencyInput } from '@hamur/ui-vue/currency-input'
import { Field } from '@hamur/ui-vue/field'
import { play } from './_play'
</script>

<template>
  <Field.Root name="balance" class="field">
    <Field.Label>Balance</Field.Label>
    <CurrencyInput.Root
      class="currency-input"
      currency="USD"
      locale="en-US"
      :format="{ currencySign: 'accounting' }"
      default-value="-1234.5"
      v-bind="play('Root')"
    >
      <CurrencyInput.Input class="input currency-input-input" v-bind="play('Input')" />
    </CurrencyInput.Root>
    <Field.Description class="muted">
      Negative amounts are shown in parentheses; type - or ( to change the sign.
    </Field.Description>
  </Field.Root>
</template>
