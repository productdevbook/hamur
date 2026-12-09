<script setup lang="ts">
import {
  CurrencyInput,
  CurrencyInputInput,
  CurrencyInputSymbol,
} from '@/components/ui/currency-input'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
</script>

<template>
  <Field class="w-64">
    <FieldLabel>Amount (USD)</FieldLabel>
    <CurrencyInput
      name="amount"
      currency="USD"
      locale="en-US"
      currency-placement="outside"
      default-value="1234.5"
      max="5000"
    >
      <CurrencyInputSymbol />
      <CurrencyInputInput auto-complete="transaction-amount" />
    </CurrencyInput>
    <FieldDescription>Up to $5,000.00</FieldDescription>
  </Field>
</template>
