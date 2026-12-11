<script setup lang="ts">
import { DateField } from '@hamur/ui-vue/date-field'
import { Field } from '@hamur/ui-vue/field'
import { play } from './_play'
</script>

<template>
  <Field.Root class="field">
    <Field.Label>Due date</Field.Label>
    <DateField.Root class="date-field" locale="en-US" today="2026-11-07" v-bind="play('Root')">
      <DateField.Input class="date-field-input" v-slot="{ segments }" v-bind="play('Input')">
        <DateField.Segment
          v-for="segment in segments"
          :key="segment.index"
          :segment="segment"
          class="date-field-segment"
          v-bind="play('Segment')"
        />
      </DateField.Input>
      <DateField.Clear class="date-field-clear" v-bind="play('Clear')">×</DateField.Clear>
    </DateField.Root>
  </Field.Root>
</template>
