<script setup lang="ts">
import { DateField, DateFieldClear, DateFieldInput } from '@/components/ui/date-field'
import { Field, FieldLabel } from '@/components/ui/field'
</script>

<!-- shadcn has no Date Field; its box is the Input's, its segments the text inside. -->
<template>
  <Field>
    <FieldLabel>Due date</FieldLabel>
    <DateField default-value="2026-11-07">
      <DateFieldInput />
      <DateFieldClear />
    </DateField>
  </Field>
</template>
