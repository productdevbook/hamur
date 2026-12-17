<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TimePicker as TimePickerPrimitive } from '@hamur/ui-vue/time-picker'
import { timePickerColumnLabelClassName } from '../../styles/time-picker.ts'
import { cn } from '../../styles/utils.ts'
const props = defineProps<{
  class?: HTMLAttributes['class']
  type: InstanceType<typeof TimePickerPrimitive.ColumnLabel>['$props']['type']
}>()
</script>

<template>
  <TimePickerPrimitive.ColumnLabel
    :type="type"
    data-slot="time-picker-column-label"
    :class="cn(timePickerColumnLabelClassName, props.class)"
  >
    <slot />
  </TimePickerPrimitive.ColumnLabel>
</template>
