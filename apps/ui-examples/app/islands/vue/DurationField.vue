<script setup lang="ts">
import { DurationField } from '@hamur/ui-vue/duration-field'
import { Field } from '@hamur/ui-vue/field'
import { play } from './_play'
</script>

<template>
  <Field.Root class="field">
    <Field.Label>Session length</Field.Label>
    <DurationField.Root class="duration-box" default-value="PT1H30M" v-bind="play('Root')">
      <DurationField.Input class="duration-box-input" v-slot="{ segments }" v-bind="play('Input')">
        <DurationField.Segment
          v-for="segment in segments"
          :key="segment.index"
          :segment="segment"
          class="duration-box-segment"
          v-bind="play('Segment')"
        />
      </DurationField.Input>
      <DurationField.Clear class="duration-box-clear" v-bind="play('Clear')">×</DurationField.Clear>
    </DurationField.Root>
  </Field.Root>
</template>
