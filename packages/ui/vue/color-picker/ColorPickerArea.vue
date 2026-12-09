<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ColorPicker as ColorPickerPrimitive } from '@hamur/ui-vue/color-picker'
import { colorPickerAreaClassName } from '../../styles/color-picker.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ColorPickerPrimitive.Area
    data-slot="color-picker-area"
    :class="cn(colorPickerAreaClassName, props.class)"
  >
    <slot />
  </ColorPickerPrimitive.Area>
</template>
