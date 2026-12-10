<script setup lang="ts">
import { DateField } from '@hamur/ui-vue/date-field'
import { Field } from '@hamur/ui-vue/field'
</script>

<template>
  <Field.Root class="field">
    <Field.Label>Birthday</Field.Label>
    <!-- auto-complete="bday" puts bday-month, bday-day and bday-year on the segments (WCAG 1.3.5). -->
    <DateField.Root class="date-field" locale="en-US" today="2026-11-07" auto-complete="bday">
      <DateField.Input class="date-field-input" />
    </DateField.Root>
  </Field.Root>
</template>
