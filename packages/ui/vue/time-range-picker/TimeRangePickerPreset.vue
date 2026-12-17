<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TimeRangePicker as TimeRangePickerPrimitive } from '@hamur/ui-vue/time-range-picker'
import { datePickerPresetClassName } from '../../styles/date-picker.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'
const props = defineProps<{
  class?: HTMLAttributes['class']
  value: InstanceType<typeof TimeRangePickerPrimitive.Preset>['$props']['value']
}>()
</script>

<template>
  <TimeRangePickerPrimitive.Preset
    :value="value"
    v-slot="state"
    data-slot="time-range-picker-preset"
    :class="
      cn(buttonVariants({ variant: 'ghost', size: 'sm' }), datePickerPresetClassName, props.class)
    "
  >
    <slot v-bind="state" />
  </TimeRangePickerPrimitive.Preset>
</template>
