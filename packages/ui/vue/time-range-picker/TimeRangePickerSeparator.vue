<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TimeRangePicker as TimeRangePickerPrimitive } from '@hamur/ui-vue/time-range-picker'
import { dateRangePickerSeparatorClassName } from '../../styles/date-range-picker.ts'
import { cn } from '../../styles/utils.ts'
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TimeRangePickerPrimitive.Separator
    data-slot="time-range-picker-separator"
    :class="cn(dateRangePickerSeparatorClassName, props.class)"
  >
    <slot>–</slot>
  </TimeRangePickerPrimitive.Separator>
</template>
