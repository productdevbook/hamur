<script setup lang="ts">
import { Field } from '@hamur/ui-vue/field'
import { YearField } from '@hamur/ui-vue/year-field'
import { play } from './_play'
</script>

<template>
  <Field.Root name="born" class="field">
    <Field.Label>Birth year</Field.Label>
    <YearField.Root
      class="date-field"
      locale="en-US"
      today="2026-11-07"
      max="2026"
      auto-complete="bday"
      v-bind="play('Root')"
    >
      <YearField.Input class="date-field-input" v-slot="{ segments }" v-bind="play('Input')">
        <YearField.Segment
          v-for="segment in segments"
          :key="segment.index"
          :segment="segment"
          class="date-field-segment"
          v-bind="play('Segment')"
        />
      </YearField.Input>
      <YearField.Clear class="date-field-clear" v-bind="play('Clear')">×</YearField.Clear>
    </YearField.Root>
  </Field.Root>
</template>
