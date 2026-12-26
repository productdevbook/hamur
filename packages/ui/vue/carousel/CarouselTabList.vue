<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Carousel as CarouselPrimitive } from '@hamur/ui-vue/carousel'
import { carouselTabListClassName } from '../../styles/carousel.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <CarouselPrimitive.TabList
    data-slot="carousel-tab-list"
    :class="cn(carouselTabListClassName, props.class)"
  >
    <slot />
    <template v-if="$slots.tab" #tab="page">
      <slot name="tab" v-bind="page" />
    </template>
  </CarouselPrimitive.TabList>
</template>
