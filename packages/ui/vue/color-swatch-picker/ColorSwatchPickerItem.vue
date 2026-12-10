<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ColorSwatchPicker as ColorSwatchPickerPrimitive } from '@hamur/ui-vue/color-swatch-picker'
import { colorSwatchPickerItemClassName } from '../../styles/color-swatch-picker.ts'
import { cn } from '../../styles/utils.ts'

// `value` is declared because the Base UI item requires it; every other Base UI prop falls
// through.
const props = defineProps<{ class?: HTMLAttributes['class']; value: string }>()
</script>

<template>
  <ColorSwatchPickerPrimitive.Item
    :value="value"
    data-slot="color-swatch-picker-item"
    :class="cn(colorSwatchPickerItemClassName, props.class)"
  >
    <slot />
  </ColorSwatchPickerPrimitive.Item>
</template>
