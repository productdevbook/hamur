<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { DatePicker as DatePickerPrimitive } from '@hamur/ui-vue/date-picker'
import { datePickerSegmentClassName } from '../../styles/date-picker.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{
  class?: HTMLAttributes['class']
  segment: InstanceType<typeof DatePickerPrimitive.Segment>['$props']['segment']
}>()
</script>

<template>
  <DatePickerPrimitive.Segment
    :segment="segment"
    data-slot="date-picker-segment"
    :class="cn(datePickerSegmentClassName, props.class)"
  />
</template>
