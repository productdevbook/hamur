<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Carousel as CarouselPrimitive } from '@hamur/ui-vue/carousel'
import {
  carouselItemClassName,
  carouselItemHorizontalClassName,
  carouselItemVerticalClassName,
} from '../../styles/carousel.ts'
import { cn } from '../../styles/utils.ts'
import { useCarousel } from './Carousel.vue'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()

const carousel = useCarousel()
</script>

<template>
  <CarouselPrimitive.Slide
    data-slot="carousel-item"
    :class="
      cn(
        carouselItemClassName,
        carousel.orientation === 'horizontal'
          ? carouselItemHorizontalClassName
          : carouselItemVerticalClassName,
        props.class,
      )
    "
  >
    <slot />
  </CarouselPrimitive.Slide>
</template>
