<script setup lang="ts">
import { Carousel } from '@hamur/ui-vue/carousel'

const slides = [
  { title: 'Dunes', text: 'Wind sets the shape of the sand.' },
  { title: 'Glacier', text: 'Ice that moves a few metres a year.' },
  { title: 'Harbor', text: 'Boats in at dusk, out before dawn.' },
  { title: 'Canyon', text: 'A river cut it over millions of years.' },
]
</script>

<template>
  <Carousel.Root class="carousel carousel-vertical" aria-label="Places" orientation="vertical">
    <div class="carousel-side">
      <Carousel.Previous class="button button-square carousel-arrow carousel-prev" />
      <Carousel.TabList class="carousel-tabs">
        <template #tab="page">
          <Carousel.Tab :page="page.index" class="carousel-tab" />
        </template>
      </Carousel.TabList>
      <Carousel.Next class="button button-square carousel-arrow carousel-next" />
    </div>
    <Carousel.Viewport class="carousel-viewport" tabindex="0">
      <Carousel.Slide v-for="slide in slides" :key="slide.title" class="carousel-slide">
        <p class="carousel-slide-title">{{ slide.title }}</p>
        <p class="muted">{{ slide.text }}</p>
      </Carousel.Slide>
    </Carousel.Viewport>
  </Carousel.Root>
</template>
