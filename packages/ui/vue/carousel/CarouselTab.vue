<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Carousel as CarouselPrimitive } from '@hamur/ui-vue/carousel'
import { carouselTabClassName } from '../../styles/carousel.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class']; page: number }>()
</script>

<template>
  <CarouselPrimitive.Tab
    :page="props.page"
    data-slot="carousel-tab"
    :class="cn(carouselTabClassName, props.class)"
  >
    <slot />
  </CarouselPrimitive.Tab>
</template>
