<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { WeekPicker as WeekPickerPrimitive } from '@hamur/ui-vue/week-picker'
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
  <WeekPickerPrimitive.Positioner
    data-slot="week-picker-positioner"
    :align="align"
    :side-offset="sideOffset"
    :class="cn(popoverContentPositionerClassName, props.class)"
  >
    <slot />
  </WeekPickerPrimitive.Positioner>
</template>
