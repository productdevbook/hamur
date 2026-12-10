<script setup lang="ts">
import { DateField } from '@hamur/ui-vue/date-field'
import { Field } from '@hamur/ui-vue/field'
</script>

<template>
  <Field.Root class="field">
    <Field.Label>Start date</Field.Label>
    <DateField.Root class="date-field" locale="en-US" today="2026-11-07" :auto-advance="false">
      <DateField.Input class="date-field-input" />
    </DateField.Root>
    <Field.Description class="muted"
      >Focus stays on a part when it is full. Press Tab or the right arrow to move
      on.</Field.Description
    >
  </Field.Root>
</template>
