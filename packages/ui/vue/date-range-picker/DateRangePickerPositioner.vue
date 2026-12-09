<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { DateRangePicker as DateRangePickerPrimitive } from '@hamur/ui-vue/date-range-picker'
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
  <DateRangePickerPrimitive.Positioner
    data-slot="date-range-picker-positioner"
    :align="align"
    :side-offset="sideOffset"
    :class="cn(popoverContentPositionerClassName, props.class)"
  >
    <slot />
  </DateRangePickerPrimitive.Positioner>
</template>
