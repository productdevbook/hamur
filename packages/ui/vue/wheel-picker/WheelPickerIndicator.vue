<script setup lang="ts">
import { WheelPicker as WheelPickerPrimitive } from '@hamur/ui-vue/wheel-picker'
import { wheelPickerIndicatorClassName } from '../../styles/wheel-picker.ts'
import { cn } from '../../styles/utils.ts'
import type { HTMLAttributes } from 'vue'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <WheelPickerPrimitive.Indicator
    data-slot="wheel-picker-indicator"
    :class="cn(wheelPickerIndicatorClassName, props.class)"
  >
    <slot />
  </WheelPickerPrimitive.Indicator>
</template>
