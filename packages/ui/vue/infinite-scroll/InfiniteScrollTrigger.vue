<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { VariantProps } from 'class-variance-authority'
import { InfiniteScroll as InfiniteScrollPrimitive } from '@hamur/ui-vue/infinite-scroll'
import { infiniteScrollTriggerClassName } from '../../styles/infinite-scroll.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

type ButtonVariants = VariantProps<typeof buttonVariants>

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    variant?: ButtonVariants['variant']
    size?: ButtonVariants['size']
  }>(),
  { variant: 'outline', size: 'sm' },
)
</script>

<template>
  <InfiniteScrollPrimitive.Trigger
    data-slot="infinite-scroll-trigger"
    :class="
      cn(
        buttonVariants({ variant: props.variant, size: props.size }),
        infiniteScrollTriggerClassName,
        props.class,
      )
    "
  >
    <slot />
  </InfiniteScrollPrimitive.Trigger>
</template>
