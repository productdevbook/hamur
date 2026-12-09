<script setup lang="ts">
import { YearField, YearFieldClear, YearFieldInput } from '@/components/ui/year-field'
import { Field, FieldLabel } from '@/components/ui/field'
</script>

<template>
  <Field>
    <FieldLabel>Birth year</FieldLabel>
    <YearField default-value="1990" today="2026-11-07" locale="en-US">
      <YearFieldInput />
      <YearFieldClear />
    </YearField>
  </Field>
</template>
