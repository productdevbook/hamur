<script setup lang="ts">
import { Carousel } from '@hamur/ui-vue/carousel'

const slides = [
  { title: 'Dunes', text: 'Wind sets the shape of the sand.' },
  { title: 'Glacier', text: 'Ice that moves a few metres a year.' },
  { title: 'Harbor', text: 'Boats in at dusk, out before dawn.' },
  { title: 'Canyon', text: 'A river cut it over millions of years.' },
  { title: 'Forest', text: 'Rain on moss and old cedar.' },
]
</script>

<template>
  <Carousel.Root class="carousel" aria-label="Places">
    <div class="carousel-bar">
      <Carousel.Value class="carousel-value" />
      <Carousel.Previous class="button button-square carousel-arrow carousel-prev" />
      <Carousel.Next class="button button-square carousel-arrow carousel-next" />
    </div>
    <Carousel.Viewport class="carousel-viewport" tabindex="0">
      <Carousel.Slide v-for="slide in slides" :key="slide.title" class="carousel-slide">
        <p class="carousel-slide-title">{{ slide.title }}</p>
        <p class="muted">{{ slide.text }}</p>
      </Carousel.Slide>
    </Carousel.Viewport>
    <Carousel.TabList class="carousel-thumbs">
      <Carousel.Tab
        v-for="(slide, index) in slides"
        :key="slide.title"
        :page="index"
        class="carousel-thumb"
      >
        {{ slide.title }}
      </Carousel.Tab>
    </Carousel.TabList>
  </Carousel.Root>
</template>
