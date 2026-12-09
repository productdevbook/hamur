<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { YearPicker as YearPickerPrimitive } from '@hamur/ui-vue/year-picker'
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
  <YearPickerPrimitive.Positioner
    data-slot="year-picker-positioner"
    :align="align"
    :side-offset="sideOffset"
    :class="cn(popoverContentPositionerClassName, props.class)"
  >
    <slot />
  </YearPickerPrimitive.Positioner>
</template>
