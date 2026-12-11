<script setup lang="ts">
import { ref } from 'vue'
import { Carousel, type CarouselRootChangeEventDetails } from '@hamur/ui-vue/carousel'

const slides = [
  { title: 'Dunes', text: 'Wind sets the shape of the sand.' },
  { title: 'Glacier', text: 'Ice that moves a few metres a year.' },
  { title: 'Harbor', text: 'Boats in at dusk, out before dawn.' },
  { title: 'Canyon', text: 'A river cut it over millions of years.' },
  { title: 'Forest', text: 'Rain on moss and old cedar.' },
]
const value = ref(0)
const reason = ref('none yet')
function onValueChange(next: number, details: CarouselRootChangeEventDetails) {
  value.value = next
  reason.value = details.reason
}
</script>

<template>
  <div class="stack">
    <Carousel.Root
      class="carousel"
      aria-label="Places"
      :value="value"
      @value-change="onValueChange"
    >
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
    </Carousel.Root>
    <div class="carousel-bar">
      <button type="button" class="button" @click="value = 0">First</button>
      <button type="button" class="button" @click="value = slides.length - 1">Last</button>
    </div>
    <p class="muted">Value {{ value }} · {{ reason }}</p>
  </div>
</template>
