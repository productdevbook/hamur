<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'vue'
import { Spotlight as SpotlightPrimitive } from '@hamur/ui-vue/spotlight'
import { spotlightCloseClassName, spotlightCloseLabelClassName } from '../../styles/spotlight.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  }>(),
  { variant: 'ghost', size: 'icon-sm' },
)
</script>

<template>
  <SpotlightPrimitive.Close
    data-slot="spotlight-close"
    :class="cn(buttonVariants({ variant, size }), spotlightCloseClassName, props.class)"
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
        <path d="M18 6 6 18" />
        <path d="m6 6 12 12" /></svg
      ><span :class="spotlightCloseLabelClassName">Close</span>
    </slot>
  </SpotlightPrimitive.Close>
</template>
