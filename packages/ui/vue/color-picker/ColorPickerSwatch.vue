<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ColorPicker as ColorPickerPrimitive } from '@hamur/ui-vue/color-picker'
import { colorPickerSwatchClassName } from '../../styles/color-picker.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ColorPickerPrimitive.Swatch
    data-slot="color-picker-swatch"
    :class="cn(colorPickerSwatchClassName, props.class)"
  >
    <slot />
  </ColorPickerPrimitive.Swatch>
</template>
