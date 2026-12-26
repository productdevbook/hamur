<script setup lang="ts">
import { SwipeActions as SwipeActionsPrimitive } from '@hamur/ui-vue/swipe-actions'
import { swipeActionsActionClassName } from '../../styles/swipe-actions.ts'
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
  { variant: 'default', size: 'sm' },
)
</script>

<template>
  <SwipeActionsPrimitive.Action
    data-slot="swipe-actions-action"
    :class="cn(buttonVariants({ variant, size }), swipeActionsActionClassName, props.class)"
  >
    <slot />
  </SwipeActionsPrimitive.Action>
</template>
