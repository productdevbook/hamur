<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { DateRangePicker as DateRangePickerPrimitive } from '@hamur/ui-vue/date-range-picker'
import { datePickerSegmentClassName } from '../../styles/date-picker.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{
  class?: HTMLAttributes['class']
  segment: InstanceType<typeof DateRangePickerPrimitive.Segment>['$props']['segment']
}>()
</script>

<template>
  <DateRangePickerPrimitive.Segment
    :segment="segment"
    data-slot="date-range-picker-segment"
    :class="cn(datePickerSegmentClassName, props.class)"
  />
</template>
