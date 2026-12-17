<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TimeRangePicker as TimeRangePickerPrimitive } from '@hamur/ui-vue/time-range-picker'
import { popoverContentPositionerClassName } from '../../styles/popover.ts'
import { cn } from '../../styles/utils.ts'

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    align?: 'start' | 'center' | 'end'
    sideOffset?: number
  }>(),
  { align: 'start', sideOffset: 4 },
)
</script>

<template>
  <TimeRangePickerPrimitive.Positioner
    data-slot="time-range-picker-positioner"
    :align="align"
    :side-offset="sideOffset"
    :class="cn(popoverContentPositionerClassName, props.class)"
  >
    <slot />
  </TimeRangePickerPrimitive.Positioner>
</template>
