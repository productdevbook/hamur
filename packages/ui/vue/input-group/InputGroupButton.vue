<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'vue'
import { inputGroupButtonVariants } from '../../styles/input-group.ts'
import { cn } from '../../styles/utils.ts'
import { Button, buttonVariants } from '../button'

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    type?: 'button' | 'submit' | 'reset'
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof inputGroupButtonVariants>['size']
  }>(),
  { type: 'button', variant: 'ghost', size: 'xs' },
)
</script>

<template>
  <Button
    :type="type"
    :data-size="size"
    :variant="variant"
    :class="cn(inputGroupButtonVariants({ size }), props.class)"
  >
    <slot />
  </Button>
</template>
