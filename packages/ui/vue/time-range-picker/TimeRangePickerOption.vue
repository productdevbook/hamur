<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TimeRangePicker as TimeRangePickerPrimitive } from '@hamur/ui-vue/time-range-picker'
import { timePickerOptionClassName } from '../../styles/time-picker.ts'
import { cn } from '../../styles/utils.ts'
const props = defineProps<{
  class?: HTMLAttributes['class']
  option: NonNullable<InstanceType<typeof TimeRangePickerPrimitive.Option>['$props']['option']>
}>()
</script>

<template>
  <TimeRangePickerPrimitive.Option
    :option="option"
    data-slot="time-range-picker-option"
    :class="cn(timePickerOptionClassName, props.class)"
  >
    <slot>{{ option.label }}</slot>
  </TimeRangePickerPrimitive.Option>
</template>
