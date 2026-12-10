<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'vue'
import { ColorPicker as ColorPickerPrimitive } from '@hamur/ui-vue/color-picker'
import { colorPickerEyeDropperClassName } from '../../styles/color-picker.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  }>(),
  { variant: 'outline', size: 'icon' },
)
</script>

<template>
  <ColorPickerPrimitive.EyeDropper
    data-slot="color-picker-eye-dropper"
    :class="cn(buttonVariants({ variant, size }), colorPickerEyeDropperClassName, props.class)"
  >
    <slot>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path
          d="m12 9-8.414 8.414A2 2 0 0 0 3 18.828v1.344a2 2 0 0 1-.586 1.414A2 2 0 0 1 3.828 21h1.344a2 2 0 0 0 1.414-.586L15 12"
        />
        <path d="m18 9 .4.4a1 1 0 1 1-3 3l-3.8-3.8a1 1 0 1 1 3-3l.4.4 3.4-3.4a1 1 0 1 1 3 3z" />
        <path d="m2 22 .414-.414" />
      </svg>
    </slot>
  </ColorPickerPrimitive.EyeDropper>
</template>
