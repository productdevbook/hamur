<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ColorPicker as ColorPickerPrimitive } from '@hamur/ui-vue/color-picker'
import { colorPickerChannelInputClassName } from '../../styles/color-picker.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{
  class?: HTMLAttributes['class']
  channel:
    | 'hue'
    | 'saturation'
    | 'brightness'
    | 'lightness'
    | 'chroma'
    | 'red'
    | 'green'
    | 'blue'
    | 'alpha'
}>()
</script>

<template>
  <ColorPickerPrimitive.ChannelInput
    :channel="channel"
    data-slot="color-picker-channel-input"
    :class="cn(colorPickerChannelInputClassName, props.class)"
  />
</template>
