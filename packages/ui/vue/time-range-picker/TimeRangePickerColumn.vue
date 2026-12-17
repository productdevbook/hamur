<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TimeRangePicker as TimeRangePickerPrimitive } from '@hamur/ui-vue/time-range-picker'
import { timePickerColumnClassName } from '../../styles/time-picker.ts'
import { cn } from '../../styles/utils.ts'
import TimeRangePickerOption from './TimeRangePickerOption.vue'
const props = defineProps<{
  class?: HTMLAttributes['class']
  type: InstanceType<typeof TimeRangePickerPrimitive.Column>['$props']['type']
}>()
</script>

<template>
  <TimeRangePickerPrimitive.Column
    v-slot="slotProps"
    :type="type"
    data-slot="time-range-picker-column"
    :class="cn(timePickerColumnClassName, props.class)"
  >
    <slot v-bind="slotProps">
      <TimeRangePickerOption
        v-for="option in slotProps.options"
        :key="option.key"
        :option="option"
      />
    </slot>
  </TimeRangePickerPrimitive.Column>
</template>
