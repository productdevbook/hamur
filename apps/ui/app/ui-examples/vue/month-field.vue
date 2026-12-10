<script setup lang="ts">
import { MonthField, MonthFieldClear, MonthFieldInput } from '@/components/ui/month-field'
import { Field, FieldLabel } from '@/components/ui/field'
</script>

<template>
  <Field>
    <FieldLabel>Card expiry</FieldLabel>
    <MonthField default-value="2028-04" today="2026-11-07" locale="en-US">
      <MonthFieldInput />
      <MonthFieldClear />
    </MonthField>
  </Field>
</template>
