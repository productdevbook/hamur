<script setup lang="ts">
import { WheelPicker as WheelPickerPrimitive } from '@hamur/ui-vue/wheel-picker'
import { wheelPickerClassName } from '../../styles/wheel-picker.ts'
import { cn } from '../../styles/utils.ts'
import type { HTMLAttributes } from 'vue'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <WheelPickerPrimitive.Root
    data-slot="wheel-picker"
    :class="cn(wheelPickerClassName, props.class)"
  >
    <slot />
  </WheelPickerPrimitive.Root>
</template>
