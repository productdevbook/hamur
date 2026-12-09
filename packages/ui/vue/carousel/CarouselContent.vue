<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Carousel as CarouselPrimitive } from '@hamur/ui-vue/carousel'
import {
  carouselContentHorizontalClassName,
  carouselContentVerticalClassName,
  carouselViewportClassName,
} from '../../styles/carousel.ts'
import { cn } from '../../styles/utils.ts'
import { useCarousel } from './Carousel.vue'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()

const carousel = useCarousel()
</script>

<template>
  <CarouselPrimitive.Viewport
    data-slot="carousel-content"
    :class="
      cn(
        carouselViewportClassName,
        carousel.orientation === 'horizontal'
          ? carouselContentHorizontalClassName
          : carouselContentVerticalClassName,
        props.class,
      )
    "
  >
    <slot />
  </CarouselPrimitive.Viewport>
</template>
