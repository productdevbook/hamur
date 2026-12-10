<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MonthPicker as MonthPickerPrimitive } from '@hamur/ui-vue/month-picker'
import { monthPickerSegmentClassName } from '../../styles/month-picker.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{
  class?: HTMLAttributes['class']
  segment: InstanceType<typeof MonthPickerPrimitive.Segment>['$props']['segment']
}>()
</script>

<template>
  <MonthPickerPrimitive.Segment
    :segment="segment"
    data-slot="month-picker-segment"
    :class="cn(monthPickerSegmentClassName, props.class)"
  />
</template>
