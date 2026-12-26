<script setup lang="ts">
import { WheelPicker as WheelPickerPrimitive } from '@hamur/ui-vue/wheel-picker'
import { wheelPickerItemClassName } from '../../styles/wheel-picker.ts'
import { cn } from '../../styles/utils.ts'
import type { HTMLAttributes } from 'vue'

const props = defineProps<{ value: unknown; class?: HTMLAttributes['class'] }>()
</script>

<template>
  <WheelPickerPrimitive.Item
    :value="props.value"
    data-slot="wheel-picker-item"
    :class="cn(wheelPickerItemClassName, props.class)"
  >
    <slot />
  </WheelPickerPrimitive.Item>
</template>
