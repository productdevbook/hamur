<script lang="ts">
  import { Carousel } from '@hamur/ui-svelte/carousel'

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

<Carousel.Root class="carousel carousel-multiple" aria-label="New arrivals">
  <div class="carousel-bar">
    <Carousel.Value class="carousel-value" />
    <Carousel.Previous class="button button-square carousel-arrow carousel-prev" />
    <Carousel.Next class="button button-square carousel-arrow carousel-next" />
  </div>
  <Carousel.Viewport class="carousel-viewport" tabindex={0}>
    {#each items as item (item)}
      <Carousel.Slide class="carousel-slide">
        <p class="carousel-slide-title">{item}</p>
      </Carousel.Slide>
    {/each}
  </Carousel.Viewport>
  <Carousel.TabList class="carousel-tabs">
    {#snippet children(pages)}
      {#each pages as page (page.index)}
        <Carousel.Tab page={page.index} class="carousel-tab" />
      {/each}
    {/snippet}
  </Carousel.TabList>
</Carousel.Root>
