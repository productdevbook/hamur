<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'vue'
import { h, mergeProps } from 'vue'
import { Carousel as CarouselPrimitive } from '@hamur/ui-vue/carousel'
import {
  carouselButtonClassName,
  carouselButtonIconClassName,
  carouselButtonLabelClassName,
  carouselPreviousHorizontalClassName,
  carouselPreviousVerticalClassName,
} from '../../styles/carousel.ts'
import { cn } from '../../styles/utils.ts'
import { Button, buttonVariants } from '../button'
import { useCarousel } from './Carousel.vue'

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  }>(),
  { variant: 'outline', size: 'icon-sm' },
)

const carousel = useCarousel()

// The headless button renders the Button item; the carousel disables it at the ends.
const button = (buttonProps: Record<string, unknown>) =>
  h(
    Button,
    mergeProps(buttonProps, {
      variant: props.variant,
      size: props.size,
      class: cn(
        carouselButtonClassName,
        carousel.orientation === 'horizontal'
          ? carouselPreviousHorizontalClassName
          : carouselPreviousVerticalClassName,
      ),
    }),
  )
</script>

<template>
  <CarouselPrimitive.Previous data-slot="carousel-previous" :class="props.class" :render="button">
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      :class="carouselButtonIconClassName"
    >
      <path d="m15 18-6-6 6-6" />
    </svg>
    <span :class="carouselButtonLabelClassName">Previous slide</span>
  </CarouselPrimitive.Previous>
</template>
