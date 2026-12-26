<script setup lang="ts">
import { Repeater as RepeaterPrimitive } from '@hamur/ui-vue/repeater'
import { repeaterAddClassName } from '../../styles/repeater.ts'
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
  <RepeaterPrimitive.Add
    data-slot="repeater-add"
    :class="cn(buttonVariants({ variant, size }), repeaterAddClassName, props.class)"
  >
    <slot />
  </RepeaterPrimitive.Add>
</template>
