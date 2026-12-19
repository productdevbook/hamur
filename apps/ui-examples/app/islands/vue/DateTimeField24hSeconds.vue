<script setup lang="ts">
import { ref } from 'vue'
import { DateTimeField } from '@hamur/ui-vue/date-time-field'
import { Field } from '@hamur/ui-vue/field'

const value = ref<string | null>(null)
</script>

<template>
  <Field.Root class="field">
    <Field.Label>Departure</Field.Label>
    <DateTimeField.Root
      class="date-field"
      locale="en-GB"
      today="2026-11-07"
      :hour-cycle="24"
      granularity="second"
      @value-change="(next: string | null) => (value = next)"
    >
      <DateTimeField.Input class="date-field-input" />
      <DateTimeField.Clear class="date-field-clear">×</DateTimeField.Clear>
    </DateTimeField.Root>
    <p class="muted">Value: {{ value ?? 'none' }}</p>
  </Field.Root>
</template>
