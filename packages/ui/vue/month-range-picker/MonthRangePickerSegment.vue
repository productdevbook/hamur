<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MonthRangePicker as MonthRangePickerPrimitive } from '@hamur/ui-vue/month-range-picker'
import { monthPickerSegmentClassName } from '../../styles/month-picker.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{
  class?: HTMLAttributes['class']
  segment: InstanceType<typeof MonthRangePickerPrimitive.Segment>['$props']['segment']
}>()
</script>

<template>
  <MonthRangePickerPrimitive.Segment
    :segment="segment"
    data-slot="month-range-picker-segment"
    :class="cn(monthPickerSegmentClassName, props.class)"
  />
</template>
