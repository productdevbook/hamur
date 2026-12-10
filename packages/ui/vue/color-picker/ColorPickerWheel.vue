<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ColorPicker as ColorPickerPrimitive } from '@hamur/ui-vue/color-picker'
import { colorPickerWheelClassName } from '../../styles/color-picker.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ColorPickerPrimitive.Wheel
    data-slot="color-picker-wheel"
    :class="cn(colorPickerWheelClassName, props.class)"
  >
    <slot />
  </ColorPickerPrimitive.Wheel>
</template>
