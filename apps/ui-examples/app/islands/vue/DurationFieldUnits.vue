<script setup lang="ts">
import { DurationField } from '@hamur/ui-vue/duration-field'
import { Field } from '@hamur/ui-vue/field'
</script>

<template>
  <div class="stack">
    <Field.Root class="field">
      <Field.Label>Rental period</Field.Label>
      <DurationField.Root
        class="duration-box"
        largest-unit="days"
        default-value="P2DT3H"
      >
        <DurationField.Input class="duration-box-input" />
      </DurationField.Root>
    </Field.Root>
    <Field.Root class="field">
      <Field.Label>Lap time</Field.Label>
      <DurationField.Root
        class="duration-box"
        largest-unit="minutes"
        granularity="millisecond"
        default-value="PT1M42.5S"
      >
        <DurationField.Input class="duration-box-input" />
      </DurationField.Root>
    </Field.Root>
    <Field.Root class="field">
      <Field.Label>Clip length (h:mm:ss)</Field.Label>
      <DurationField.Root
        class="duration-box"
        unit-display="none"
        granularity="second"
        default-value="PT1H4M30S"
      >
        <DurationField.Input class="duration-box-input" />
      </DurationField.Root>
    </Field.Root>
  </div>
</template>
