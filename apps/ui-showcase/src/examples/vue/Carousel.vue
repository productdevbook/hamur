<script setup lang="ts">
import { Carousel } from '@hamur/ui-vue/carousel'
import { play } from '../play'

const slides = [
  { title: 'Dunes', text: 'Wind sets the shape of the sand.' },
  { title: 'Glacier', text: 'Ice that moves a few metres a year.' },
  { title: 'Harbor', text: 'Boats in at dusk, out before dawn.' },
  { title: 'Canyon', text: 'A river cut it over millions of years.' },
  { title: 'Forest', text: 'Rain on moss and old cedar.' },
]
</script>

<template>
  <Carousel.Root class="carousel" aria-label="Places" v-bind="play('Root')">
    <div class="carousel-bar">
      <Carousel.Value class="carousel-value" v-bind="play('Value')" />
      <Carousel.Previous
        class="button button-square carousel-arrow carousel-prev"
        v-bind="play('Previous')"
      />
      <Carousel.Next
        class="button button-square carousel-arrow carousel-next"
        v-bind="play('Next')"
      />
    </div>
    <Carousel.Viewport class="carousel-viewport" tabindex="0" v-bind="play('Viewport')">
      <Carousel.Slide
        v-for="slide in slides"
        :key="slide.title"
        class="carousel-slide"
        v-bind="play('Slide')"
      >
        <p class="carousel-slide-title">{{ slide.title }}</p>
        <p class="muted">{{ slide.text }}</p>
      </Carousel.Slide>
    </Carousel.Viewport>
    <Carousel.TabList class="carousel-tabs" v-bind="play('TabList')">
      <template #tab="page">
        <Carousel.Tab :page="page.index" class="carousel-tab" v-bind="play('Tab')" />
      </template>
    </Carousel.TabList>
  </Carousel.Root>
</template>
