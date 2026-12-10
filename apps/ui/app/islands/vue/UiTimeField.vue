<script setup lang="ts">
import { TimeField, TimeFieldClear, TimeFieldInput } from '@hamur/ui/vue/time-field'
import { Field, FieldLabel } from '@hamur/ui/vue/field'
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
