<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'vue'
import { SignaturePad as SignaturePadPrimitive } from '@hamur/ui-vue/signature-pad'
import { signaturePadButtonClassName } from '../../styles/signature-pad.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  }>(),
  { variant: 'ghost', size: 'icon-xs' },
)
</script>

<template>
  <SignaturePadPrimitive.Undo
    data-slot="signature-pad-undo"
    :class="cn(buttonVariants({ variant, size }), signaturePadButtonClassName, props.class)"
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
        <path d="M9 14 4 9l5-5" />
        <path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11" />
      </svg>
    </slot>
  </SignaturePadPrimitive.Undo>
</template>
