<script setup lang="ts">
import { ref } from 'vue'
import { DateTimeField } from '@hamur/ui-vue/date-time-field'
import { Field } from '@hamur/ui-vue/field'
import { play } from './_play'

const value = ref<string | null>(null)
</script>

<template>
  <Field.Root class="field">
    <Field.Label>Meeting</Field.Label>
    <DateTimeField.Root
      class="date-field"
      locale="en-US"
      today="2026-11-07"
      @value-change="(next: string | null) => (value = next)"
      v-bind="play('Root')"
    >
      <DateTimeField.Input class="date-field-input" v-slot="{ segments }" v-bind="play('Input')">
        <DateTimeField.Segment
          v-for="segment in segments"
          :key="segment.index"
          :segment="segment"
          class="date-field-segment"
          v-bind="play('Segment')"
        />
      </DateTimeField.Input>
      <DateTimeField.Clear class="date-field-clear" v-bind="play('Clear')">×</DateTimeField.Clear>
    </DateTimeField.Root>
    <p class="muted">Value: {{ value ?? 'none' }}</p>
  </Field.Root>
</template>
