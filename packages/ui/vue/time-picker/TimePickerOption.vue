<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TimePicker as TimePickerPrimitive } from '@hamur/ui-vue/time-picker'
import { timePickerOptionClassName } from '../../styles/time-picker.ts'
import { cn } from '../../styles/utils.ts'
const props = defineProps<{
  class?: HTMLAttributes['class']
  option: NonNullable<InstanceType<typeof TimePickerPrimitive.Option>['$props']['option']>
}>()
</script>

<template>
  <TimePickerPrimitive.Option
    :option="option"
    data-slot="time-picker-option"
    :class="cn(timePickerOptionClassName, props.class)"
  >
    <slot>{{ option.label }}</slot>
  </TimePickerPrimitive.Option>
</template>
