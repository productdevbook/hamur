<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { YearRangePicker as YearRangePickerPrimitive } from '@hamur/ui-vue/year-range-picker'
import { yearPickerSegmentClassName } from '../../styles/year-picker.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{
  class?: HTMLAttributes['class']
  segment: InstanceType<typeof YearRangePickerPrimitive.Segment>['$props']['segment']
}>()
</script>

<template>
  <YearRangePickerPrimitive.Segment
    :segment="segment"
    data-slot="year-range-picker-segment"
    :class="cn(yearPickerSegmentClassName, props.class)"
  />
</template>
