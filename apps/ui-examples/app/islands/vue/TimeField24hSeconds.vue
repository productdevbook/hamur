<script setup lang="ts">
import { ref } from 'vue'
import { TimeField } from '@hamur/ui-vue/time-field'
import { Field } from '@hamur/ui-vue/field'

const value = ref<string | null>(null)
</script>

<template>
  <Field.Root class="field">
    <Field.Label>Lap time</Field.Label>
    <TimeField.Root
      class="date-field"
      locale="en-US"
      today="2026-11-07"
      :hour-cycle="24"
      granularity="second"
      @value-change="(next: string | null) => (value = next)"
    >
      <TimeField.Input class="date-field-input" />
    </TimeField.Root>
    <p class="muted">Value: {{ value ?? 'none' }}</p>
  </Field.Root>
</template>
