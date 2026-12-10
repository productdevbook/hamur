<script setup lang="ts">
import { Carousel } from '@hamur/ui-vue/carousel'

const items = [
  'Linen shirt',
  'Wool scarf',
  'Canvas tote',
  'Leather belt',
  'Cotton socks',
  'Rain jacket',
  'Knit beanie',
  'Denim cap',
]
</script>

<template>
  <Carousel.Root class="carousel carousel-multiple" aria-label="New arrivals">
    <div class="carousel-bar">
      <Carousel.Value class="carousel-value" />
      <Carousel.Previous class="button button-square carousel-arrow carousel-prev" />
      <Carousel.Next class="button button-square carousel-arrow carousel-next" />
    </div>
    <Carousel.Viewport class="carousel-viewport" tabindex="0">
      <Carousel.Slide v-for="item in items" :key="item" class="carousel-slide">
        <p class="carousel-slide-title">{{ item }}</p>
      </Carousel.Slide>
    </Carousel.Viewport>
    <Carousel.TabList class="carousel-tabs">
      <template #tab="page">
        <Carousel.Tab :page="page.index" class="carousel-tab" />
      </template>
    </Carousel.TabList>
  </Carousel.Root>
</template>
