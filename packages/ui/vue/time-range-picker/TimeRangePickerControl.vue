<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TimeRangePicker as TimeRangePickerPrimitive } from '@hamur/ui-vue/time-range-picker'
import { dateRangePickerControlClassName } from '../../styles/date-range-picker.ts'
import { datePickerControlClassName } from '../../styles/date-picker.ts'
import { cn } from '../../styles/utils.ts'
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TimeRangePickerPrimitive.Control
    data-slot="time-range-picker-control"
    :class="cn(datePickerControlClassName, dateRangePickerControlClassName, props.class)"
  >
    <slot />
  </TimeRangePickerPrimitive.Control>
</template>
