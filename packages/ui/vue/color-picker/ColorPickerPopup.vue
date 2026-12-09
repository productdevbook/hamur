<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ColorPicker as ColorPickerPrimitive } from '@hamur/ui-vue/color-picker'
import { colorPickerPopupClassName } from '../../styles/color-picker.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ColorPickerPrimitive.Popup
    data-slot="color-picker-popup"
    :class="cn(colorPickerPopupClassName, props.class)"
  >
    <slot />
  </ColorPickerPrimitive.Popup>
</template>
