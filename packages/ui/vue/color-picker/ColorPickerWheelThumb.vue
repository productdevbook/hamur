<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ColorPicker as ColorPickerPrimitive } from '@hamur/ui-vue/color-picker'
import { colorPickerWheelThumbClassName } from '../../styles/color-picker.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ColorPickerPrimitive.WheelThumb
    data-slot="color-picker-wheel-thumb"
    :class="cn(colorPickerWheelThumbClassName, props.class)"
  >
    <slot />
  </ColorPickerPrimitive.WheelThumb>
</template>
