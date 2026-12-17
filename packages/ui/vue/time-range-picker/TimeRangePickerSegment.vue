<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TimeRangePicker as TimeRangePickerPrimitive } from '@hamur/ui-vue/time-range-picker'
import { datePickerSegmentClassName } from '../../styles/date-picker.ts'
import { cn } from '../../styles/utils.ts'
const props = defineProps<{
  class?: HTMLAttributes['class']
  segment: InstanceType<typeof TimeRangePickerPrimitive.Segment>['$props']['segment']
}>()
</script>

<template>
  <TimeRangePickerPrimitive.Segment
    :segment="segment"
    data-slot="time-range-picker-segment"
    :class="cn(datePickerSegmentClassName, props.class)"
  />
</template>
