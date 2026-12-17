<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TimePicker as TimePickerPrimitive } from '@hamur/ui-vue/time-picker'
import { datePickerSegmentClassName } from '../../styles/date-picker.ts'
import { cn } from '../../styles/utils.ts'
const props = defineProps<{
  class?: HTMLAttributes['class']
  segment: InstanceType<typeof TimePickerPrimitive.Segment>['$props']['segment']
}>()
</script>

<template>
  <TimePickerPrimitive.Segment
    :segment="segment"
    data-slot="time-picker-segment"
    :class="cn(datePickerSegmentClassName, props.class)"
  />
</template>
