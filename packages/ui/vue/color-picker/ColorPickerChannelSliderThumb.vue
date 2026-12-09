<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ColorPicker as ColorPickerPrimitive } from '@hamur/ui-vue/color-picker'
import { colorPickerChannelSliderThumbClassName } from '../../styles/color-picker.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ColorPickerPrimitive.ChannelSliderThumb
    data-slot="color-picker-channel-slider-thumb"
    :class="cn(colorPickerChannelSliderThumbClassName, props.class)"
  >
    <slot />
  </ColorPickerPrimitive.ChannelSliderThumb>
</template>
