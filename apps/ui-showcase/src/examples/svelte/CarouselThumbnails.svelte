<script lang="ts">
  import { Carousel } from '@hamur/ui-svelte/carousel'

  const slides = [
    { title: 'Dunes', text: 'Wind sets the shape of the sand.' },
    { title: 'Glacier', text: 'Ice that moves a few metres a year.' },
    { title: 'Harbor', text: 'Boats in at dusk, out before dawn.' },
    { title: 'Canyon', text: 'A river cut it over millions of years.' },
    { title: 'Forest', text: 'Rain on moss and old cedar.' },
  ]
</script>

<Carousel.Root class="carousel" aria-label="Places">
  <div class="carousel-bar">
    <Carousel.Value class="carousel-value" />
    <Carousel.Previous class="button button-square carousel-arrow carousel-prev" />
    <Carousel.Next class="button button-square carousel-arrow carousel-next" />
  </div>
  <Carousel.Viewport class="carousel-viewport" tabindex="0">
    {#each slides as slide (slide.title)}
      <Carousel.Slide class="carousel-slide">
        <p class="carousel-slide-title">{slide.title}</p>
        <p class="muted">{slide.text}</p>
      </Carousel.Slide>
    {/each}
  </Carousel.Viewport>
  <Carousel.TabList class="carousel-thumbs">
    {#each slides as slide, index (slide.title)}
      <Carousel.Tab page={index} class="carousel-thumb">{slide.title}</Carousel.Tab>
    {/each}
  </Carousel.TabList>
</Carousel.Root>
