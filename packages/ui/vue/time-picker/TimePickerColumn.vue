<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TimePicker as TimePickerPrimitive } from '@hamur/ui-vue/time-picker'
import { timePickerColumnClassName } from '../../styles/time-picker.ts'
import { cn } from '../../styles/utils.ts'
import TimePickerOption from './TimePickerOption.vue'
const props = defineProps<{
  class?: HTMLAttributes['class']
  type: InstanceType<typeof TimePickerPrimitive.Column>['$props']['type']
}>()
</script>

<template>
  <TimePickerPrimitive.Column
    v-slot="slotProps"
    :type="type"
    data-slot="time-picker-column"
    :class="cn(timePickerColumnClassName, props.class)"
  >
    <slot v-bind="slotProps">
      <TimePickerOption v-for="option in slotProps.options" :key="option.key" :option="option" />
    </slot>
  </TimePickerPrimitive.Column>
</template>
