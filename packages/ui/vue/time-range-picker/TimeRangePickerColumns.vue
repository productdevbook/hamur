<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TimeRangePicker as TimeRangePickerPrimitive } from '@hamur/ui-vue/time-range-picker'
import { timePickerColumnsClassName } from '../../styles/time-picker.ts'
import { cn } from '../../styles/utils.ts'
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TimeRangePickerPrimitive.Columns
    data-slot="time-range-picker-columns"
    :class="cn(timePickerColumnsClassName, props.class)"
  >
    <slot />
  </TimeRangePickerPrimitive.Columns>
</template>
