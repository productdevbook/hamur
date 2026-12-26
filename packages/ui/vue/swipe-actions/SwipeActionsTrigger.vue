<script setup lang="ts">
import { SwipeActions as SwipeActionsPrimitive } from '@hamur/ui-vue/swipe-actions'
import { swipeActionsTriggerClassName } from '../../styles/swipe-actions.ts'
import { cn } from '../../styles/utils.ts'
import type { VariantProps } from 'class-variance-authority'
import { buttonVariants } from '../button'
import type { HTMLAttributes } from 'vue'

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
  <SwipeActionsPrimitive.Trigger
    data-slot="swipe-actions-trigger"
    :class="cn(buttonVariants({ variant, size }), swipeActionsTriggerClassName, props.class)"
  >
    <slot />
  </SwipeActionsPrimitive.Trigger>
</template>
