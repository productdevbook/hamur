<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TimeRangePicker as TimeRangePickerPrimitive } from '@hamur/ui-vue/time-range-picker'
import { timePickerColumnLabelClassName } from '../../styles/time-picker.ts'
import { cn } from '../../styles/utils.ts'
const props = defineProps<{
  class?: HTMLAttributes['class']
  type: InstanceType<typeof TimeRangePickerPrimitive.ColumnLabel>['$props']['type']
}>()
</script>

<template>
  <TimeRangePickerPrimitive.ColumnLabel
    :type="type"
    data-slot="time-range-picker-column-label"
    :class="cn(timePickerColumnLabelClassName, props.class)"
  >
    <slot />
  </TimeRangePickerPrimitive.ColumnLabel>
</template>
