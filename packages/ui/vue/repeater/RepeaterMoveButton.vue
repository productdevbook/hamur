<script setup lang="ts">
import { Repeater as RepeaterPrimitive } from '@hamur/ui-vue/repeater'
import { repeaterMoveButtonClassName } from '../../styles/repeater.ts'
import { cn } from '../../styles/utils.ts'
import type { VariantProps } from 'class-variance-authority'
import { buttonVariants } from '../button'
import type { HTMLAttributes } from 'vue'

const props = withDefaults(
  defineProps<{
    to: 'previous' | 'next' | 'first' | 'last'
    class?: HTMLAttributes['class']
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  }>(),
  { variant: 'ghost', size: 'icon-xs' },
)
</script>

<template>
  <RepeaterPrimitive.MoveButton
    :to="props.to"
    data-slot="repeater-move-button"
    :class="cn(buttonVariants({ variant, size }), repeaterMoveButtonClassName, props.class)"
  >
    <slot />
  </RepeaterPrimitive.MoveButton>
</template>
