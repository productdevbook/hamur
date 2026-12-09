<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'vue'
import { ColorPicker as ColorPickerPrimitive } from '@hamur/ui-vue/color-picker'
import { colorPickerTriggerSwatchClassName } from '../../styles/color-picker.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    variant?: VariantProps<typeof buttonVariants>['variant']
  }>(),
  { variant: 'outline' },
)
</script>

<template>
  <ColorPickerPrimitive.Trigger
    data-slot="color-picker-trigger"
    :class="cn(buttonVariants({ variant, class: props.class }))"
  >
    <span aria-hidden="true" :class="colorPickerTriggerSwatchClassName" />
    <slot />
  </ColorPickerPrimitive.Trigger>
</template>
