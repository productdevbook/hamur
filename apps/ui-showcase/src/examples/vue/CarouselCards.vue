<script setup lang="ts">
import { Carousel } from '@hamur/ui-vue/carousel'

const articles = [
  { id: 'scroll-snap', title: 'Scroll snap in practice', text: '6 min read' },
  { id: 'focus', title: 'Where focus should go', text: '4 min read' },
  { id: 'motion', title: 'Motion people can stop', text: '5 min read' },
  { id: 'targets', title: 'Targets big enough to hit', text: '3 min read' },
  { id: 'names', title: 'Names a screen reader says', text: '7 min read' },
  { id: 'tabs', title: 'Tabs that pick a slide', text: '4 min read' },
]
</script>

<template>
  <Carousel.Root
    class="carousel carousel-cards"
    aria-label="Articles"
    offscreen-slides="interactive"
    mouse-drag
  >
    <div class="carousel-bar">
      <Carousel.Value class="carousel-value" />
      <Carousel.Previous class="button button-square carousel-arrow carousel-prev" />
      <Carousel.Next class="button button-square carousel-arrow carousel-next" />
    </div>
    <Carousel.Viewport class="carousel-viewport">
      <Carousel.Slide v-for="article in articles" :key="article.id" class="carousel-slide">
        <a class="carousel-card" :href="`#${article.id}`">
          <span class="carousel-slide-title">{{ article.title }}</span>
          <span class="muted">{{ article.text }}</span>
        </a>
      </Carousel.Slide>
    </Carousel.Viewport>
  </Carousel.Root>
</template>
