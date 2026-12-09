<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ColorPicker as ColorPickerPrimitive } from '@hamur/ui-vue/color-picker'
import { colorPickerAreaThumbClassName } from '../../styles/color-picker.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ColorPickerPrimitive.AreaThumb
    data-slot="color-picker-area-thumb"
    :class="cn(colorPickerAreaThumbClassName, props.class)"
  >
    <slot />
  </ColorPickerPrimitive.AreaThumb>
</template>
