<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { VariantProps } from 'class-variance-authority'
import { AnimatedImage as AnimatedImagePrimitive } from '@hamur/ui-vue/animated-image'
import { animatedImagePlayControlClassName } from '../../styles/animated-image.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

type ButtonVariants = VariantProps<typeof buttonVariants>

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    variant?: ButtonVariants['variant']
    size?: ButtonVariants['size']
  }>(),
  { variant: 'ghost', size: 'icon-sm' },
)
</script>

<template>
  <AnimatedImagePrimitive.PlayControl
    data-slot="animated-image-play-control"
    :class="
      cn(
        buttonVariants({ variant: props.variant, size: props.size }),
        animatedImagePlayControlClassName,
        props.class,
      )
    "
    ><slot
  /></AnimatedImagePrimitive.PlayControl>
</template>
