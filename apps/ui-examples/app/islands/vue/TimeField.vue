<script setup lang="ts">
import { TimeField } from '@hamur/ui-vue/time-field'
import { Field } from '@hamur/ui-vue/field'
import { play } from './_play'
</script>

<template>
  <Field.Root class="field">
    <Field.Label>Start time</Field.Label>
    <TimeField.Root
      class="date-field"
      locale="en-US"
      today="2026-11-07"
      :hour-cycle="12"
      v-bind="play('Root')"
    >
      <TimeField.Input class="date-field-input" v-slot="{ segments }" v-bind="play('Input')">
        <TimeField.Segment
          v-for="segment in segments"
          :key="segment.index"
          :segment="segment"
          class="date-field-segment"
          v-bind="play('Segment')"
        />
      </TimeField.Input>
      <TimeField.Clear class="date-field-clear" v-bind="play('Clear')">×</TimeField.Clear>
    </TimeField.Root>
  </Field.Root>
</template>
