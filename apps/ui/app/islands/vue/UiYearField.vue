<script setup lang="ts">
import { YearField, YearFieldClear, YearFieldInput } from '@hamur/ui/vue/year-field'
import { Field, FieldLabel } from '@hamur/ui/vue/field'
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
