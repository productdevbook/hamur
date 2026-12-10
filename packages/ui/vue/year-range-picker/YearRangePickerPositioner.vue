<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { YearRangePicker as YearRangePickerPrimitive } from '@hamur/ui-vue/year-range-picker'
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
  <YearRangePickerPrimitive.Positioner
    data-slot="year-range-picker-positioner"
    :align="align"
    :side-offset="sideOffset"
    :class="cn(popoverContentPositionerClassName, props.class)"
  >
    <slot />
  </YearRangePickerPrimitive.Positioner>
</template>
