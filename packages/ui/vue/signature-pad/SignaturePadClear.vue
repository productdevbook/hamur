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
  <SignaturePadPrimitive.Clear
    data-slot="signature-pad-clear"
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
        <path
          d="M21 21H8a2 2 0 0 1-1.42-.587l-3.994-3.999a2 2 0 0 1 0-2.828l10-10a2 2 0 0 1 2.829 0l5.999 6a2 2 0 0 1 0 2.828L12.834 21"
        />
        <path d="m5.082 11.09 8.828 8.828" />
      </svg>
    </slot>
  </SignaturePadPrimitive.Clear>
</template>
