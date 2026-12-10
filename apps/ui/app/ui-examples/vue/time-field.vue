<script setup lang="ts">
import { TimeField, TimeFieldClear, TimeFieldInput } from '@/components/ui/time-field'
import { Field, FieldLabel } from '@/components/ui/field'
</script>

<!-- shadcn has no Time Field; its box is the Input's, its segments the text inside. -->
<template>
  <Field>
    <FieldLabel>Start time</FieldLabel>
    <TimeField default-value="14:30" :hour-cycle="12">
      <TimeFieldInput />
      <TimeFieldClear />
    </TimeField>
  </Field>
</template>
