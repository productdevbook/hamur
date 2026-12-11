<script setup lang="ts">
import { Field } from '@hamur/ui-vue/field'
import { MonthField } from '@hamur/ui-vue/month-field'
import { play } from './_play'
</script>

<template>
  <Field.Root name="expiry" class="field">
    <Field.Label>Expiry date</Field.Label>
    <MonthField.Root
      class="date-field"
      locale="en-US"
      today="2026-11-07"
      min="2026-11"
      auto-complete="cc-exp"
      v-bind="play('Root')"
    >
      <MonthField.Input class="date-field-input" v-slot="{ segments }" v-bind="play('Input')">
        <MonthField.Segment
          v-for="segment in segments"
          :key="segment.index"
          :segment="segment"
          class="date-field-segment"
          v-bind="play('Segment')"
        />
      </MonthField.Input>
      <MonthField.Clear class="date-field-clear" v-bind="play('Clear')">×</MonthField.Clear>
    </MonthField.Root>
    <Field.Description class="muted">The month and year printed on the card.</Field.Description>
  </Field.Root>
</template>
