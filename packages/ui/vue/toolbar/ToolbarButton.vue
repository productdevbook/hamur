<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'vue'
import { Toolbar as ToolbarPrimitive } from '@hamur/ui-vue/toolbar'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

// Buttons and links take the Button item's `buttonVariants`, ghost and link at size sm by default,
// so a toolbar reads like a row of ghost buttons.
const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  }>(),
  { variant: 'ghost', size: 'sm' },
)
</script>

<template>
  <ToolbarPrimitive.Button
    data-slot="toolbar-button"
    :class="cn(buttonVariants({ variant, size, class: props.class }))"
  >
    <slot />
  </ToolbarPrimitive.Button>
</template>
