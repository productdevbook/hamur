<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ColorPicker as ColorPickerPrimitive } from '@hamur/ui-vue/color-picker'
import { colorPickerPositionerClassName } from '../../styles/color-picker.ts'
import { cn } from '../../styles/utils.ts'

const props = withDefaults(
  defineProps<{ class?: HTMLAttributes['class']; sideOffset?: number }>(),
  {
    sideOffset: 4,
  },
)
</script>

<template>
  <ColorPickerPrimitive.Positioner
    data-slot="color-picker-positioner"
    :side-offset="sideOffset"
    :class="cn(colorPickerPositionerClassName, props.class)"
  >
    <slot />
  </ColorPickerPrimitive.Positioner>
</template>
