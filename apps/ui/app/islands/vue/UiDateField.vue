<script setup lang="ts">
import { DateField, DateFieldClear, DateFieldInput } from '@hamur/ui/vue/date-field'
import { Field, FieldLabel } from '@hamur/ui/vue/field'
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
