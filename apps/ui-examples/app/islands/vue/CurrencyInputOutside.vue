<script setup lang="ts">
import { CurrencyInput } from '@hamur/ui-vue/currency-input'
import { Field } from '@hamur/ui-vue/field'
import { play } from './_play'
</script>

<template>
  <Field.Root name="amount" class="field">
    <Field.Label>Amount (EUR)</Field.Label>
    <CurrencyInput.Root
      class="currency-input currency-input-outside"
      currency="EUR"
      locale="de-DE"
      currency-placement="outside"
      default-value="1234.5"
      v-bind="play('Root')"
    >
      <CurrencyInput.Symbol class="currency-input-symbol" v-bind="play('Symbol')" />
      <CurrencyInput.Input class="input currency-input-input" v-bind="play('Input')" />
    </CurrencyInput.Root>
  </Field.Root>
</template>
