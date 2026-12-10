<script setup lang="ts">
import {
  DateTimeField,
  DateTimeFieldClear,
  DateTimeFieldInput,
} from '@/components/ui/date-time-field'
import { Field, FieldLabel } from '@/components/ui/field'
</script>

<!-- shadcn has no Date Time Field; its box is the Input's, its segments the text inside. -->
<template>
  <Field>
    <FieldLabel>Meeting</FieldLabel>
    <DateTimeField default-value="2026-11-07T14:30" :hour-cycle="12">
      <DateTimeFieldInput />
      <DateTimeFieldClear />
    </DateTimeField>
  </Field>
</template>
