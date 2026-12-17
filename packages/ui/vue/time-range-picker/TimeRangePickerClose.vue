<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TimeRangePicker as TimeRangePickerPrimitive } from '@hamur/ui-vue/time-range-picker'
import { timePickerCloseClassName } from '../../styles/time-picker.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TimeRangePickerPrimitive.Close
    data-slot="time-range-picker-close"
    :class="
      cn(buttonVariants({ variant: 'outline', size: 'sm' }), timePickerCloseClassName, props.class)
    "
  >
    <slot />
  </TimeRangePickerPrimitive.Close>
</template>
