<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TimeRangePicker as TimeRangePickerPrimitive } from '@hamur/ui-vue/time-range-picker'
import { dateRangePickerInputClassName } from '../../styles/date-range-picker.ts'
import { cn } from '../../styles/utils.ts'
import TimeRangePickerSegment from './TimeRangePickerSegment.vue'
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TimeRangePickerPrimitive.Input
    v-slot="{ segments }"
    data-slot="time-range-picker-input"
    :class="cn(dateRangePickerInputClassName, props.class)"
  >
    <slot :segments="segments">
      <TimeRangePickerSegment v-for="segment in segments" :key="segment.index" :segment="segment" />
    </slot>
  </TimeRangePickerPrimitive.Input>
</template>
