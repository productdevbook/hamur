<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'vue'
import { ColorPicker as ColorPickerPrimitive } from '@hamur/ui-vue/color-picker'
import { colorPickerCloseClassName } from '../../styles/color-picker.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  }>(),
  { variant: 'outline', size: 'sm' },
)
</script>

<template>
  <ColorPickerPrimitive.Close
    data-slot="color-picker-close"
    :class="cn(buttonVariants({ variant, size }), colorPickerCloseClassName, props.class)"
  >
    <slot>Done</slot>
  </ColorPickerPrimitive.Close>
</template>
