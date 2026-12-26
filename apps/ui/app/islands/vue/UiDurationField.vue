<script setup lang="ts">
import { DurationField, DurationFieldClear, DurationFieldInput } from '@hamur/ui/vue/duration-field'
import { Field, FieldLabel } from '@hamur/ui/vue/field'
</script>

<template>
  <Field>
    <FieldLabel>Travel time</FieldLabel>
    <DurationField default-value="PT1H30M" granularity="minute">
      <DurationFieldInput />
      <DurationFieldClear />
    </DurationField>
  </Field>
</template>
