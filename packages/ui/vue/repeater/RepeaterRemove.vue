<script setup lang="ts">
import { Repeater as RepeaterPrimitive } from '@hamur/ui-vue/repeater'
import { repeaterRemoveClassName } from '../../styles/repeater.ts'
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
  { variant: 'ghost', size: 'icon-xs' },
)
</script>

<template>
  <RepeaterPrimitive.Remove
    data-slot="repeater-remove"
    :class="cn(buttonVariants({ variant, size }), repeaterRemoveClassName, props.class)"
  >
    <slot />
  </RepeaterPrimitive.Remove>
</template>
